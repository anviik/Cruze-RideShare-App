/**
 * /api/trips – trip management
 */
const express = require('express');
const { body, query, validationResult } = require('express-validator');
const axios = require('axios');
const router = express.Router();
const auth = require('../middleware/auth');
const supabase = require('../lib/supabase');
const { getDistanceAndDuration } = require('../lib/maps');

// ── Haversine distance (miles) ─────────────────────────────
function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 3958.8;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── GET /api/trips/public – unauthenticated browse ────────
router.get('/public', async (_req, res) => {
  const { data: trips, error } = await supabase
    .from('trips')
    .select('id, from_address, to_address, depart_time, seats_available, distance_miles, duration_minutes, driver:profiles!driver_id(full_name)')
    .eq('status', 'open')
    .gt('seats_available', 0)
    .gte('depart_time', new Date().toISOString())
    .order('depart_time', { ascending: true })
    .limit(20);

  if (error) {
    return res.status(500).json({ error: 'Failed to fetch trips' });
  }

  res.json({ trips });
});

// ── POST /api/trips – driver creates a trip ────────────────
router.post(
  '/',
  auth,
  [
    body('from_address').isString().notEmpty().withMessage('from_address is required'),
    body('from_lat').isFloat().withMessage('from_lat must be a number'),
    body('from_lng').isFloat().withMessage('from_lng must be a number'),
    body('to_address').isString().notEmpty().withMessage('to_address is required'),
    body('to_lat').isFloat().withMessage('to_lat must be a number'),
    body('to_lng').isFloat().withMessage('to_lng must be a number'),
    body('depart_time').isISO8601().withMessage('depart_time must be an ISO 8601 datetime'),
    body('seats_total')
      .isInt({ min: 1, max: 8 })
      .withMessage('seats_total must be between 1 and 8'),
    body('notes').optional().isString().isLength({ max: 500 }),
    body('price_per_seat').optional().isFloat({ min: 0 }).withMessage('price_per_seat must be >= 0'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    if (req.profile.role !== 'driver') {
      return res.status(403).json({ error: 'Only drivers can create trips' });
    }

    const {
      from_address, from_lat, from_lng,
      to_address, to_lat, to_lng,
      depart_time, seats_total, notes, price_per_seat,
    } = req.body;

    // Attempt to get distance/duration from Google Maps
    let distance_miles = null;
    let duration_minutes = null;
    const mapResult = await getDistanceAndDuration(
      { lat: from_lat, lng: from_lng },
      { lat: to_lat, lng: to_lng }
    );
    if (mapResult) {
      distance_miles = mapResult.distance_miles;
      duration_minutes = mapResult.duration_minutes;
    }

    const { data: trip, error } = await supabase
      .from('trips')
      .insert({
        driver_id: req.profile.id,
        from_address,
        from_lat,
        from_lng,
        to_address,
        to_lat,
        to_lng,
        depart_time,
        seats_total,
        seats_available: seats_total,
        notes: notes || null,
        price_per_seat: price_per_seat != null ? parseFloat(price_per_seat) : 0,
        distance_miles,
        duration_minutes,
      })
      .select()
      .single();

    if (error) {
      console.error('Create trip error:', error);
      return res.status(500).json({ error: 'Failed to create trip' });
    }

    res.status(201).json({ trip });
  }
);

// ── GET /api/trips/ranked – ranked trips (calls matcher) ───
// IMPORTANT: This must be defined BEFORE /:id to avoid conflicts
router.get(
  '/ranked',
  auth,
  async (req, res) => {
    const { from_lat, from_lng, to_lat, to_lng, radius_miles = 10, date, rider_lat, rider_lng } = req.query;

    if (!from_lat || !from_lng) {
      return res.status(400).json({ error: 'from_lat and from_lng are required' });
    }

    const fLat = parseFloat(from_lat);
    const fLng = parseFloat(from_lng);
    const radius = parseFloat(radius_miles);

    // Fetch candidate trips
    let query = supabase
      .from('trips')
      .select('*, driver:profiles!driver_id(id, full_name, avatar_url, phone)')
      .eq('status', 'open')
      .gt('seats_available', 0)
      .neq('driver_id', req.profile.id);

    if (date) {
      const dayStart = new Date(date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(date);
      dayEnd.setHours(23, 59, 59, 999);
      query = query.gte('depart_time', dayStart.toISOString()).lte('depart_time', dayEnd.toISOString());
    }

    const { data: trips, error: tripsError } = await query.limit(100);
    if (tripsError) {
      return res.status(500).json({ error: 'Failed to fetch trips' });
    }

    // Filter by radius
    const nearby = trips.filter((t) => haversineDistance(fLat, fLng, t.from_lat, t.from_lng) <= radius);

    if (nearby.length === 0) {
      return res.json({ trips: [] });
    }

    // Call matcher service
    const rLat = parseFloat(rider_lat || from_lat);
    const rLng = parseFloat(rider_lng || from_lng);

    try {
      const matcherUrl = process.env.MATCHER_URL || 'http://matcher:8000';
      const matchPayload = {
        rider_lat: rLat,
        rider_lng: rLng,
        trips: nearby.map((t) => ({
          id: t.id,
          from_lat: t.from_lat,
          from_lng: t.from_lng,
          to_lat: t.to_lat,
          to_lng: t.to_lng,
          depart_time: t.depart_time,
          seats_available: t.seats_available,
          distance_miles: t.distance_miles,
          duration_minutes: t.duration_minutes,
        })),
      };

      const matchResponse = await axios.post(`${matcherUrl}/rank`, matchPayload, { timeout: 5000 });
      const rankedData = matchResponse.data.ranked_trips;

      // Merge match scores back into trip objects
      const scoreMap = {};
      rankedData.forEach((r) => { scoreMap[r.id] = r; });

      const rankedTrips = rankedData
        .map((r) => ({
          ...nearby.find((t) => t.id === r.id),
          pickup_miles: r.pickup_miles,
          detour_miles: r.detour_miles,
          score: r.score,
          eta_minutes: r.eta_minutes,
        }))
        .filter(Boolean);

      return res.json({ trips: rankedTrips });
    } catch (matcherErr) {
      // Matcher unavailable – fall back to unranked with warning
      console.warn('Matcher service unavailable, returning unranked results:', matcherErr.message);
      return res.json({ trips: nearby, warning: 'Results not ranked – matcher unavailable' });
    }
  }
);

// ── GET /api/trips – search trips ─────────────────────────
router.get('/', auth, async (req, res) => {
  const { from_lat, from_lng, radius_miles = 10, date, limit = 20 } = req.query;

  let dbQuery = supabase
    .from('trips')
    .select('*, driver:profiles!driver_id(id, full_name, avatar_url, phone)')
    .eq('status', 'open')
    .gt('seats_available', 0)
    .neq('driver_id', req.profile.id)
    .order('depart_time', { ascending: true })
    .limit(parseInt(limit));

  if (date) {
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setHours(23, 59, 59, 999);
    dbQuery = dbQuery
      .gte('depart_time', dayStart.toISOString())
      .lte('depart_time', dayEnd.toISOString());
  }

  const { data: trips, error } = await dbQuery;

  if (error) {
    console.error('Fetch trips error:', error);
    return res.status(500).json({ error: 'Failed to fetch trips' });
  }

  // Filter by radius if coordinates provided
  let results = trips;
  if (from_lat && from_lng) {
    const fLat = parseFloat(from_lat);
    const fLng = parseFloat(from_lng);
    const radius = parseFloat(radius_miles);
    results = trips.filter((t) => haversineDistance(fLat, fLng, t.from_lat, t.from_lng) <= radius);
  }

  res.json({ trips: results });
});

// ── GET /api/trips/:id – trip detail ──────────────────────
router.get('/:id', auth, async (req, res) => {
  const { id } = req.params;

  const { data: trip, error } = await supabase
    .from('trips')
    .select(`
      *,
      driver:profiles!driver_id(id, full_name, avatar_url, phone, role),
      requests:ride_requests(
        id, status, created_at, updated_at,
        rider:profiles!rider_id(id, full_name, avatar_url, phone)
      )
    `)
    .eq('id', id)
    .single();

  if (error || !trip) {
    return res.status(404).json({ error: 'Trip not found' });
  }

  res.json({ trip });
});

// ── PUT /api/trips/:id – driver updates trip ───────────────
router.put(
  '/:id',
  auth,
  [
    body('notes').optional().isString().isLength({ max: 500 }),
    body('depart_time').optional().isISO8601(),
    body('status').optional().isIn(['open', 'cancelled']),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;

    // Verify ownership
    const { data: existing } = await supabase
      .from('trips')
      .select('driver_id')
      .eq('id', id)
      .single();

    if (!existing) return res.status(404).json({ error: 'Trip not found' });
    if (existing.driver_id !== req.profile.id) {
      return res.status(403).json({ error: 'You do not own this trip' });
    }

    const { notes, depart_time, status } = req.body;
    const updates = {};
    if (notes !== undefined) updates.notes = notes;
    if (depart_time !== undefined) updates.depart_time = depart_time;
    if (status !== undefined) updates.status = status;

    const { data: trip, error } = await supabase
      .from('trips')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return res.status(500).json({ error: 'Failed to update trip' });
    }

    res.json({ trip });
  }
);

// ── POST /api/trips/:id/request – rider requests a seat ───
router.post('/:id/request', auth, async (req, res) => {
  if (req.profile.role !== 'rider') {
    return res.status(403).json({ error: 'Only riders can request trips' });
  }

  const { id: tripId } = req.params;

  // Fetch trip to validate
  const { data: trip, error: tripError } = await supabase
    .from('trips')
    .select('*, driver:profiles!driver_id(id, user_id, full_name)')
    .eq('id', tripId)
    .single();

  if (tripError || !trip) {
    return res.status(404).json({ error: 'Trip not found' });
  }

  if (trip.driver_id === req.profile.id) {
    return res.status(400).json({ error: 'You cannot request your own trip' });
  }

  if (trip.status !== 'open') {
    return res.status(400).json({ error: 'This trip is not open for requests' });
  }

  if (trip.seats_available <= 0) {
    return res.status(400).json({ error: 'No seats available on this trip' });
  }

  // Check if rider already requested this trip
  const { data: existing } = await supabase
    .from('ride_requests')
    .select('id, status')
    .eq('trip_id', tripId)
    .eq('rider_id', req.profile.id)
    .single();

  if (existing) {
    if (existing.status === 'cancelled') {
      // Allow re-request after cancellation
      const { data: updated, error: updateError } = await supabase
        .from('ride_requests')
        .update({ status: 'pending' })
        .eq('id', existing.id)
        .select()
        .single();
      if (updateError) return res.status(500).json({ error: 'Failed to re-submit request' });

      // Notify driver
      const { createNotification } = require('../lib/notifications');
      await createNotification(
        trip.driver_id,
        'request_received',
        `${req.profile.full_name || 'A rider'} has requested a seat on your trip to ${trip.to_address}.`,
        { trip_id: tripId, request_id: updated.id, rider_name: req.profile.full_name }
      );

      return res.status(201).json({ request: updated });
    }
    return res.status(409).json({ error: 'You already have a request for this trip', existing });
  }

  const { data: request, error: insertError } = await supabase
    .from('ride_requests')
    .insert({
      trip_id: tripId,
      rider_id: req.profile.id,
    })
    .select()
    .single();

  if (insertError) {
    console.error('Create request error:', insertError);
    return res.status(500).json({ error: 'Failed to create request' });
  }

  // Notify the driver
  const { createNotification } = require('../lib/notifications');
  await createNotification(
    trip.driver_id,
    'request_received',
    `${req.profile.full_name || 'A rider'} has requested a seat on your trip to ${trip.to_address}.`,
    { trip_id: tripId, request_id: request.id, rider_name: req.profile.full_name }
  );

  res.status(201).json({ request });
});

module.exports = router;
