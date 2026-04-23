/**
 * /api/notifications
 */
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const supabase = require('../lib/supabase');

// ── GET /api/notifications ─────────────────────────────────
router.get('/', auth, async (req, res) => {
  const { unread_only } = req.query;

  let query = supabase
    .from('notifications')
    .select('*')
    .eq('user_id', req.profile.id)
    .order('created_at', { ascending: false })
    .limit(50);

  if (unread_only === 'true') {
    query = query.eq('read', false);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Fetch notifications error:', error);
    return res.status(500).json({ error: 'Failed to fetch notifications' });
  }

  const unreadCount = (data || []).filter((n) => !n.read).length;

  res.json({ notifications: data, unread_count: unreadCount });
});

// ── POST /api/notifications/:id/read ──────────────────────
router.post('/:id/read', auth, async (req, res) => {
  const { id } = req.params;

  // Verify notification belongs to current user before marking read
  const { data: notif, error: fetchError } = await supabase
    .from('notifications')
    .select('id, user_id')
    .eq('id', id)
    .single();

  if (fetchError || !notif) {
    return res.status(404).json({ error: 'Notification not found' });
  }

  if (notif.user_id !== req.profile.id) {
    return res.status(403).json({ error: 'Not your notification' });
  }

  const { data: updated, error: updateError } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', id)
    .select()
    .single();

  if (updateError) {
    return res.status(500).json({ error: 'Failed to mark notification as read' });
  }

  res.json({ notification: updated });
});

// ── POST /api/notifications/read-all ──────────────────────
router.post('/read-all', auth, async (req, res) => {
  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('user_id', req.profile.id)
    .eq('read', false);

  if (error) {
    return res.status(500).json({ error: 'Failed to mark all as read' });
  }

  res.json({ success: true });
});

module.exports = router;
