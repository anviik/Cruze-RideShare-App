/**
 * Helper to create in-app notifications.
 * Uses the service-role Supabase client so we can insert for any user.
 */
const supabase = require('./supabase');

/**
 * Create a notification for a user.
 * @param {string} userId    - profiles.id (NOT auth.users.id)
 * @param {string} type      - e.g. 'request_received', 'request_accepted', 'request_denied'
 * @param {string} message   - human-readable notification text
 * @param {object} metadata  - optional extra data stored as JSONB
 * @returns {Promise<object|null>} the created notification row
 */
async function createNotification(userId, type, message, metadata = {}) {
  const { data, error } = await supabase
    .from('notifications')
    .insert({ user_id: userId, type, message, metadata })
    .select()
    .single();

  if (error) {
    console.error('Failed to create notification:', error.message);
    return null;
  }

  return data;
}

module.exports = { createNotification };
