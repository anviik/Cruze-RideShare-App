/**
 * /api/payments – Stripe payment intents and webhook handling
 */
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const supabase = require('../lib/supabase');

// Lazy-load stripe so the backend still starts if STRIPE_SECRET_KEY is missing
function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }
  return require('stripe')(process.env.STRIPE_SECRET_KEY);
}

// ── POST /api/payments/create-intent ──────────────────────
// Rider calls this when they want to pay for a trip seat.
// Creates (or re-uses) a Stripe PaymentIntent and returns the client_secret.
router.post('/create-intent', auth, async (req, res) => {
  if (req.profile.role !== 'rider') {
    return res.status(403).json({ error: 'Only riders can initiate payments' });
  }

  const { trip_id, request_id } = req.body;
  if (!trip_id) {
    return res.status(400).json({ error: 'trip_id is required' });
  }

  // Fetch the trip to get the price
  const { data: trip, error: tripError } = await supabase
    .from('trips')
    .select('id, price_per_seat, status, seats_available, driver_id')
    .eq('id', trip_id)
    .single();

  if (tripError || !trip) {
    return res.status(404).json({ error: 'Trip not found' });
  }
  if (trip.status !== 'open') {
    return res.status(400).json({ error: 'Trip is not open for bookings' });
  }
  if (trip.seats_available <= 0) {
    return res.status(400).json({ error: 'No seats available' });
  }

  // If price is 0, no payment needed – confirm immediately
  const amountCents = Math.round((trip.price_per_seat || 0) * 100);
  if (amountCents === 0) {
    return res.json({ free: true, amount_cents: 0 });
  }

  // Check for existing pending payment for this trip/rider to avoid duplicates
  const { data: existingPayment } = await supabase
    .from('payments')
    .select('stripe_payment_intent, status')
    .eq('trip_id', trip_id)
    .eq('rider_id', req.profile.id)
    .in('status', ['pending'])
    .maybeSingle();

  if (existingPayment) {
    // Return existing intent so the client can re-use it
    try {
      const stripe = getStripe();
      const intent = await stripe.paymentIntents.retrieve(existingPayment.stripe_payment_intent);
      return res.json({ client_secret: intent.client_secret, amount_cents: amountCents });
    } catch (_) {
      // Intent may have expired – fall through to create a new one
    }
  }

  try {
    const stripe = getStripe();
    const intent = await stripe.paymentIntents.create({
      amount: amountCents,
      currency: 'usd',
      metadata: {
        trip_id,
        rider_id: req.profile.id,
        request_id: request_id || '',
        rider_name: req.profile.full_name || '',
      },
    });

    // Record the pending payment
    await supabase.from('payments').insert({
      rider_id: req.profile.id,
      trip_id,
      request_id: request_id || null,
      stripe_payment_intent: intent.id,
      amount_cents: amountCents,
      currency: 'usd',
      status: 'pending',
    });

    return res.json({ client_secret: intent.client_secret, amount_cents: amountCents });
  } catch (err) {
    console.error('Stripe create-intent error:', err);
    return res.status(500).json({ error: 'Failed to create payment intent' });
  }
});

// ── POST /api/payments/webhook ─────────────────────────────
// Stripe calls this endpoint when a payment succeeds or fails.
// Must be registered with raw body parser (before express.json()).
router.post(
  '/webhook',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.warn('STRIPE_WEBHOOK_SECRET not set – skipping signature verification');
    }

    let event;
    try {
      const stripe = getStripe();
      if (webhookSecret && sig) {
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
      } else {
        // Development: parse raw body directly
        event = JSON.parse(req.body.toString());
      }
    } catch (err) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).json({ error: 'Webhook verification failed' });
    }

    if (event.type === 'payment_intent.succeeded') {
      const intent = event.data.object;
      const { trip_id, rider_id, request_id } = intent.metadata || {};

      // Mark payment as succeeded
      await supabase
        .from('payments')
        .update({ status: 'succeeded' })
        .eq('stripe_payment_intent', intent.id);

      // If a ride request exists, accept it (this also decrements seats atomically)
      if (request_id) {
        const { error: rpcError } = await supabase
          .rpc('accept_ride_request', { request_id });
        if (rpcError) {
          console.error('accept_ride_request after payment failed:', rpcError.message);
        }
      }

      console.log(`Payment succeeded: ${intent.id} | trip=${trip_id} rider=${rider_id}`);
    }

    if (event.type === 'payment_intent.payment_failed') {
      const intent = event.data.object;
      await supabase
        .from('payments')
        .update({ status: 'failed' })
        .eq('stripe_payment_intent', intent.id);
    }

    res.json({ received: true });
  }
);

// ── GET /api/payments/trip/:tripId ────────────────────────
// Driver: see how many riders have paid for a trip
router.get('/trip/:tripId', auth, async (req, res) => {
  const { tripId } = req.params;

  // Verify the caller is the driver of this trip
  const { data: trip } = await supabase
    .from('trips')
    .select('driver_id')
    .eq('id', tripId)
    .single();

  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  if (trip.driver_id !== req.profile.id) {
    return res.status(403).json({ error: 'Not your trip' });
  }

  const { data: payments, error } = await supabase
    .from('payments')
    .select('id, rider_id, amount_cents, status, created_at, rider:profiles!rider_id(full_name, avatar_url)')
    .eq('trip_id', tripId)
    .eq('status', 'succeeded');

  if (error) return res.status(500).json({ error: 'Failed to fetch payments' });
  res.json({ payments });
});

// ── GET /api/payments/my ──────────────────────────────────
// Rider: see their own payment history
router.get('/my', auth, async (req, res) => {
  const { data: payments, error } = await supabase
    .from('payments')
    .select('id, trip_id, amount_cents, currency, status, created_at, trip:trips!trip_id(from_address, to_address, depart_time)')
    .eq('rider_id', req.profile.id)
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: 'Failed to fetch payments' });
  res.json({ payments });
});

module.exports = router;
