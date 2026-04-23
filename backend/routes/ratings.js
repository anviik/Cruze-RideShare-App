/**
 * /api/ratings – driver ratings after trip completion
 */
const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const auth = require('../middleware/auth');
const supabase = require('../lib/supabase');

// ── POST /api/ratings – submit a rating ───────────────────
router.post(
  '/',
  auth,
  [
    body('trip_id').isUUID().withMessage('trip_id must be a UUID'),
    body('rated_id').isUUID().withMessage('rated_id must be a UUID'),
    body('stars').isInt({ min: 1, max: 5 }).withMessage('stars must be 1-5'),
    body('comment').optional().isString().isLength({ max: 500 }),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { trip_id, rated_id, stars, comment } = req.body;

    // Verify the trip exists and the rater was a participant
    const { data: trip, error: tripError } = await supabase
      .from('trips')
      .select('id, driver_id, status')
      .eq('id', trip_id)
      .single();

    if (tripError || !trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    // Only allow rating after trip is completed (status = closed or cancelled)
    // We allow rating for 'closed' trips (finished) as well as still 'open' ones
    // to avoid being too strict in the MVP – drivers might not update status.

    // Check the rater participated in the trip
    const isDriver = trip.driver_id === req.profile.id;
    const { data: riderReq } = await supabase
      .from('ride_requests')
      .select('id, status')
      .eq('trip_id', trip_id)
      .eq('rider_id', req.profile.id)
      .eq('status', 'accepted')
      .maybeSingle();

    if (!isDriver && !riderReq) {
      return res.status(403).json({ error: 'You were not part of this trip' });
    }

    // Prevent self-rating
    if (rated_id === req.profile.id) {
      return res.status(400).json({ error: 'You cannot rate yourself' });
    }

    const { data: rating, error: insertError } = await supabase
      .from('ratings')
      .insert({
        trip_id,
        rater_id: req.profile.id,
        rated_id,
        stars,
        comment: comment || null,
      })
      .select()
      .single();

    if (insertError) {
      if (insertError.code === '23505') {
        return res.status(409).json({ error: 'You have already rated this trip' });
      }
      console.error('Rating insert error:', insertError);
      return res.status(500).json({ error: 'Failed to submit rating' });
    }

    res.status(201).json({ rating });
  }
);

// ── GET /api/ratings/driver/:profileId ────────────────────
// Get all ratings for a driver (public – any authenticated user)
router.get('/driver/:profileId', auth, async (req, res) => {
  const { profileId } = req.params;

  const { data: ratings, error } = await supabase
    .from('ratings')
    .select('id, stars, comment, created_at, rater:profiles!rater_id(full_name, avatar_url)')
    .eq('rated_id', profileId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) return res.status(500).json({ error: 'Failed to fetch ratings' });

  const avg = ratings.length
    ? ratings.reduce((s, r) => s + r.stars, 0) / ratings.length
    : null;

  res.json({ ratings, avg_rating: avg ? parseFloat(avg.toFixed(2)) : null, count: ratings.length });
});

module.exports = router;
