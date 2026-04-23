/**
 * /api/rider/history and /api/driver/history
 */
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const supabase = require('../lib/supabase');

// ── GET /api/rider/history ─────────────────────────────────
router.get('/rider/history', auth, async (req, res) => {
  const { status, page = 1, limit = 10 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  let query = supabase
    .from('ride_requests')
    .select(
      `
      id, status, created_at, updated_at,
      trip:trips!trip_id(
        id, from_address, to_address, depart_time,
        distance_miles, duration_minutes, status,
        driver:profiles!driver_id(id, full_name, avatar_url, phone)
      )
    `,
      { count: 'exact' }
    )
    .eq('rider_id', req.profile.id)
    .order('created_at', { ascending: false })
    .range(offset, offset + parseInt(limit) - 1);

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error, count } = await query;

  if (error) {
    console.error('Rider history error:', error);
    return res.status(500).json({ error: 'Failed to fetch ride history' });
  }

  res.json({
    requests: data,
    total: count,
    page: parseInt(page),
    limit: parseInt(limit),
    pages: Math.ceil(count / parseInt(limit)),
  });
});

// ── GET /api/driver/history ────────────────────────────────
router.get('/driver/history', auth, async (req, res) => {
  const { status, page = 1, limit = 10 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  let query = supabase
    .from('trips')
    .select(
      `
      id, from_address, to_address, depart_time,
      seats_total, seats_available, distance_miles,
      duration_minutes, status, notes, created_at,
      requests:ride_requests(
        id, status, created_at,
        rider:profiles!rider_id(id, full_name, avatar_url, phone)
      )
    `,
      { count: 'exact' }
    )
    .eq('driver_id', req.profile.id)
    .order('depart_time', { ascending: false })
    .range(offset, offset + parseInt(limit) - 1);

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error, count } = await query;

  if (error) {
    console.error('Driver history error:', error);
    return res.status(500).json({ error: 'Failed to fetch trip history' });
  }

  // Enrich each trip with request counts by status
  const enriched = (data || []).map((trip) => ({
    ...trip,
    request_counts: {
      pending: trip.requests?.filter((r) => r.status === 'pending').length || 0,
      accepted: trip.requests?.filter((r) => r.status === 'accepted').length || 0,
      denied: trip.requests?.filter((r) => r.status === 'denied').length || 0,
      cancelled: trip.requests?.filter((r) => r.status === 'cancelled').length || 0,
    },
    accepted_riders: trip.requests
      ?.filter((r) => r.status === 'accepted')
      .map((r) => r.rider) || [],
  }));

  res.json({
    trips: enriched,
    total: count,
    page: parseInt(page),
    limit: parseInt(limit),
    pages: Math.ceil(count / parseInt(limit)),
  });
});

module.exports = router;
