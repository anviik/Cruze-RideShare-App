/**
 * /api/requests/:id – accept / deny / cancel ride requests
 */
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const supabase = require('../lib/supabase');
const { createNotification } = require('../lib/notifications');

// ── POST /api/requests/:id/accept ─────────────────────────
router.post('/:id/accept', auth, async (req, res) => {
  if (req.profile.role !== 'driver') {
    return res.status(403).json({ error: 'Only drivers can accept requests' });
  }

  const { id: requestId } = req.params;

  // Fetch the request with trip ownership check
  const { data: requestRow, error: fetchError } = await supabase
    .from('ride_requests')
    .select('*, trip:trips!trip_id(id, driver_id, to_address, seats_available, status)')
    .eq('id', requestId)
    .single();

  if (fetchError || !requestRow) {
    return res.status(404).json({ error: 'Request not found' });
  }

  if (requestRow.trip.driver_id !== req.profile.id) {
    return res.status(403).json({ error: 'You do not own this trip' });
  }

  // Use the DB function for concurrency-safe acceptance
  const { data: updatedRequest, error: rpcError } = await supabase
    .rpc('accept_ride_request', { request_id: requestId });

  if (rpcError) {
    console.error('Accept RPC error:', rpcError);
    const msg = rpcError.message?.includes('No seats') ? 'No seats available' :
                 rpcError.message?.includes('not pending') ? 'Request is no longer pending' :
                 'Failed to accept request';
    return res.status(400).json({ error: msg });
  }

  // Notify the rider
  await createNotification(
    requestRow.rider_id,
    'request_accepted',
    `Your ride request to ${requestRow.trip.to_address} has been accepted! 🎉`,
    { trip_id: requestRow.trip_id, request_id: requestId }
  );

  res.json({ request: updatedRequest });
});

// ── POST /api/requests/:id/deny ───────────────────────────
router.post('/:id/deny', auth, async (req, res) => {
  if (req.profile.role !== 'driver') {
    return res.status(403).json({ error: 'Only drivers can deny requests' });
  }

  const { id: requestId } = req.params;

  const { data: requestRow, error: fetchError } = await supabase
    .from('ride_requests')
    .select('*, trip:trips!trip_id(id, driver_id, to_address)')
    .eq('id', requestId)
    .single();

  if (fetchError || !requestRow) {
    return res.status(404).json({ error: 'Request not found' });
  }

  if (requestRow.trip.driver_id !== req.profile.id) {
    return res.status(403).json({ error: 'You do not own this trip' });
  }

  if (requestRow.status !== 'pending') {
    return res.status(400).json({ error: `Cannot deny a request with status "${requestRow.status}"` });
  }

  const { data: updated, error: updateError } = await supabase
    .from('ride_requests')
    .update({ status: 'denied' })
    .eq('id', requestId)
    .select()
    .single();

  if (updateError) {
    return res.status(500).json({ error: 'Failed to deny request' });
  }

  // Notify the rider
  await createNotification(
    requestRow.rider_id,
    'request_denied',
    `Your ride request to ${requestRow.trip.to_address} was not accepted this time.`,
    { trip_id: requestRow.trip_id, request_id: requestId }
  );

  res.json({ request: updated });
});

// ── POST /api/requests/:id/cancel ─────────────────────────
router.post('/:id/cancel', auth, async (req, res) => {
  const { id: requestId } = req.params;

  const { data: requestRow, error: fetchError } = await supabase
    .from('ride_requests')
    .select('*, trip:trips!trip_id(id, driver_id, to_address, seats_available)')
    .eq('id', requestId)
    .single();

  if (fetchError || !requestRow) {
    return res.status(404).json({ error: 'Request not found' });
  }

  // Only the rider who made the request can cancel it
  if (requestRow.rider_id !== req.profile.id) {
    return res.status(403).json({ error: 'You cannot cancel this request' });
  }

  if (!['pending', 'accepted'].includes(requestRow.status)) {
    return res.status(400).json({ error: `Cannot cancel a request with status "${requestRow.status}"` });
  }

  const wasAccepted = requestRow.status === 'accepted';

  const { data: updated, error: updateError } = await supabase
    .from('ride_requests')
    .update({ status: 'cancelled' })
    .eq('id', requestId)
    .select()
    .single();

  if (updateError) {
    return res.status(500).json({ error: 'Failed to cancel request' });
  }

  // If rider was accepted, restore the seat
  if (wasAccepted) {
    await supabase
      .from('trips')
      .update({
        seats_available: requestRow.trip.seats_available + 1,
        status: 'open', // re-open if it was closed
      })
      .eq('id', requestRow.trip_id);

    // Optionally notify driver
    await createNotification(
      requestRow.trip.driver_id,
      'request_cancelled',
      `${req.profile.full_name || 'A rider'} has cancelled their accepted ride to ${requestRow.trip.to_address}.`,
      { trip_id: requestRow.trip_id, request_id: requestId }
    );
  }

  res.json({ request: updated });
});

module.exports = router;
