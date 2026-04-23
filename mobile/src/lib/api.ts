/**
 * Cruze API client for the React Native app.
 * Mirrors the web frontend's api.js but typed with TypeScript.
 */
import { supabase } from './supabase';

const BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3001';

async function getToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function apiRequest<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
  token?: string | null,
): Promise<T> {
  const tok = token !== undefined ? token : await getToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (tok) headers['Authorization'] = `Bearer ${tok}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const message =
      (data as { error?: string; message?: string }).error ||
      (data as { error?: string; message?: string }).message ||
      `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

// ── Profile ────────────────────────────────────────────────
export const getMe = () => apiRequest('GET', '/api/me');
export const updateMe = (data: unknown) => apiRequest('PUT', '/api/me', data);

// ── Trips ──────────────────────────────────────────────────
export const getPublicTrips = () =>
  apiRequest('GET', '/api/trips/public', undefined, null);

export const createTrip = (data: unknown) => apiRequest('POST', '/api/trips', data);

export const searchTrips = (params: Record<string, unknown>) => {
  const qs = new URLSearchParams(
    Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
    ) as Record<string, string>,
  ).toString();
  return apiRequest('GET', `/api/trips${qs ? `?${qs}` : ''}`);
};

export const getRankedTrips = (params: Record<string, unknown>) => {
  const qs = new URLSearchParams(
    Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
    ) as Record<string, string>,
  ).toString();
  return apiRequest('GET', `/api/trips/ranked${qs ? `?${qs}` : ''}`);
};

export const getTripById = (id: string) => apiRequest('GET', `/api/trips/${id}`);
export const updateTrip = (id: string, data: unknown) =>
  apiRequest('PUT', `/api/trips/${id}`, data);
export const requestRide = (tripId: string) =>
  apiRequest('POST', `/api/trips/${tripId}/request`, {});

// ── Requests ───────────────────────────────────────────────
export const acceptRequest = (id: string) =>
  apiRequest('POST', `/api/requests/${id}/accept`, {});
export const denyRequest = (id: string) =>
  apiRequest('POST', `/api/requests/${id}/deny`, {});
export const cancelRequest = (id: string) =>
  apiRequest('POST', `/api/requests/${id}/cancel`, {});

// ── History ────────────────────────────────────────────────
export const getRiderHistory = (params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return apiRequest('GET', `/api/rider/history${qs ? `?${qs}` : ''}`);
};

export const getDriverHistory = (params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return apiRequest('GET', `/api/driver/history${qs ? `?${qs}` : ''}`);
};

// ── Notifications ──────────────────────────────────────────
export const getNotifications = (params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return apiRequest('GET', `/api/notifications${qs ? `?${qs}` : ''}`);
};

export const markNotificationRead = (id: string) =>
  apiRequest('POST', `/api/notifications/${id}/read`, {});

export const markAllNotificationsRead = () =>
  apiRequest('POST', '/api/notifications/read-all', {});

// ── Payments ───────────────────────────────────────────────
export const createPaymentIntent = (trip_id: string, request_id?: string) =>
  apiRequest('POST', '/api/payments/create-intent', { trip_id, request_id });

export const getMyPayments = () => apiRequest('GET', '/api/payments/my');

export const getTripPayments = (tripId: string) =>
  apiRequest('GET', `/api/payments/trip/${tripId}`);

// ── Ratings ────────────────────────────────────────────────
export const submitRating = (data: {
  trip_id: string;
  rated_id: string;
  stars: number;
  comment?: string;
}) => apiRequest('POST', '/api/ratings', data);

export const getDriverRatings = (profileId: string) =>
  apiRequest('GET', `/api/ratings/driver/${profileId}`);
