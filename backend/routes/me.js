/**
 * /api/me – current user profile
 */
const express = require('express');
const { body, validationResult } = require('express-validator');
const router = express.Router();
const auth = require('../middleware/auth');
const supabase = require('../lib/supabase');

// GET /api/me
router.get('/', auth, async (req, res) => {
  res.json({ profile: req.profile });
});

// PUT /api/me
router.put(
  '/',
  auth,
  [
    body('full_name')
      .optional()
      .isString()
      .trim()
      .isLength({ min: 1, max: 100 })
      .withMessage('Full name must be 1–100 characters'),
    body('phone')
      .optional()
      .isString()
      .trim()
      .matches(/^[\d\s\-+().]{7,20}$/)
      .withMessage('Invalid phone number format'),
    body('avatar_url')
      .optional()
      .isURL()
      .withMessage('Avatar URL must be a valid URL'),
    body('role')
      .optional()
      .isIn(['rider', 'driver'])
      .withMessage('Role must be rider or driver'),
    body('about_me')
      .optional()
      .isString()
      .isLength({ max: 300 })
      .withMessage('About me must be 300 characters or less'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { full_name, phone, avatar_url, role, about_me } = req.body;
    const updates = {};
    if (full_name !== undefined) updates.full_name = full_name;
    if (phone !== undefined) updates.phone = phone;
    if (avatar_url !== undefined) updates.avatar_url = avatar_url;
    if (role !== undefined) updates.role = role;
    if (about_me !== undefined) updates.about_me = about_me;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', req.profile.id)
      .select()
      .single();

    if (error) {
      console.error('Profile update error:', error);
      return res.status(500).json({ error: 'Failed to update profile' });
    }

    res.json({ profile });
  }
);

module.exports = router;
