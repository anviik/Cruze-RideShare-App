/**
 * Cruze API client.
 * All requests go to VITE_API_URL with a Supabase JWT in the Authorization header.
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

/**
 * Base fetch wrapper.
 * @param {string} method - HTTP method
 * @param {string} path   - API path (e.g. '/api/me')
 * @param {object|null} body  - Request body (JSON)
 * @param {string} token  - Supabase JWT
 */
async function apiRequest(method, path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const message = data.error || data.message || `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data;
}

// ── Profile ────────────────────────────────────────────────
export const getMe = (token) => apiRequest('GET', '/api/me', null, token);
export const updateMe = (data, token) => apiRequest('PUT', '/api/me', data, token);

// ── Trips ──────────────────────────────────────────────────
export const getPublicTrips = () => apiRequest('GET', '/api/trips/public', null, null);
export const createTrip = (data, token) => apiRequest('POST', '/api/trips', data, token);

export const searchTrips = (params, token) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  ).toString();
  return apiRequest('GET', `/api/trips${qs ? `?${qs}` : ''}`, null, token);
};

export const getRankedTrips = (params, token) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  ).toString();
  return apiRequest('GET', `/api/trips/ranked${qs ? `?${qs}` : ''}`, null, token);
};

export const getTripById = (id, token) => apiRequest('GET', `/api/trips/${id}`, null, token);
export const updateTrip = (id, data, token) => apiRequest('PUT', `/api/trips/${id}`, data, token);
export const requestRide = (tripId, token) => apiRequest('POST', `/api/trips/${tripId}/request`, {}, token);

// ── Requests ───────────────────────────────────────────────
export const acceptRequest = (id, token) => apiRequest('POST', `/api/requests/${id}/accept`, {}, token);
export const denyRequest = (id, token) => apiRequest('POST', `/api/requests/${id}/deny`, {}, token);
export const cancelRequest = (id, token) => apiRequest('POST', `/api/requests/${id}/cancel`, {}, token);

// ── History ────────────────────────────────────────────────
export const getRiderHistory = (params = {}, token) => {
  const qs = new URLSearchParams(params).toString();
  return apiRequest('GET', `/api/rider/history${qs ? `?${qs}` : ''}`, null, token);
};

export const getDriverHistory = (params = {}, token) => {
  const qs = new URLSearchParams(params).toString();
  return apiRequest('GET', `/api/driver/history${qs ? `?${qs}` : ''}`, null, token);
};

// ── Notifications ──────────────────────────────────────────
export const getNotifications = (params = {}, token) => {
  const qs = new URLSearchParams(params).toString();
  return apiRequest('GET', `/api/notifications${qs ? `?${qs}` : ''}`, null, token);
};

export const markNotificationRead = (id, token) =>
  apiRequest('POST', `/api/notifications/${id}/read`, {}, token);

export const markAllNotificationsRead = (token) =>
  apiRequest('POST', '/api/notifications/read-all', {}, token);
