/**
 * Supertest integration tests for Cruze Backend.
 * Supabase and Maps are mocked so no real network calls are made.
 */

// ── Mock external dependencies ─────────────────────────────
jest.mock('../lib/supabase', () => {
  const mockChain = () => {
    const chain = {
      select: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      neq: jest.fn().mockReturnThis(),
      gt: jest.fn().mockReturnThis(),
      gte: jest.fn().mockReturnThis(),
      lte: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      range: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: null, error: null }),
      rpc: jest.fn().mockResolvedValue({ data: null, error: null }),
    };
    return chain;
  };

  return {
    from: jest.fn(() => mockChain()),
    rpc: jest.fn().mockResolvedValue({ data: null, error: null }),
    auth: {
      getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'test-uid' } }, error: null }),
    },
  };
});

jest.mock('../lib/maps', () => ({
  getDistanceAndDuration: jest.fn().mockResolvedValue({
    distance_miles: 12.5,
    duration_minutes: 22,
  }),
}));

jest.mock('../lib/notifications', () => ({
  createNotification: jest.fn().mockResolvedValue({ id: 'notif-1' }),
}));

// ── Mock auth middleware ────────────────────────────────────
jest.mock('../middleware/auth', () => (req, _res, next) => {
  req.user = { id: 'test-uid' };
  req.profile = {
    id: 'profile-driver-1',
    user_id: 'test-uid',
    role: 'driver',
    full_name: 'Test Driver',
  };
  next();
});

const request = require('supertest');
const app = require('../index');
const supabase = require('../lib/supabase');

// ── Helper: reset all mocks between tests ──────────────────
beforeEach(() => {
  jest.clearAllMocks();
});

// ── Health check ───────────────────────────────────────────
describe('GET /health', () => {
  it('returns 200 with service info', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('cruze-backend');
  });
});

// ── GET /api/me ────────────────────────────────────────────
describe('GET /api/me', () => {
  it('returns the current user profile', async () => {
    const res = await request(app)
      .get('/api/me')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).toBe(200);
    expect(res.body.profile).toBeDefined();
    expect(res.body.profile.id).toBe('profile-driver-1');
  });
});

// ── POST /api/trips ────────────────────────────────────────
describe('POST /api/trips', () => {
  const validTrip = {
    from_address: '123 Main St, Springfield',
    from_lat: 37.7749,
    from_lng: -122.4194,
    to_address: 'Stanford University, Palo Alto',
    to_lat: 37.4275,
    to_lng: -122.1697,
    depart_time: '2024-06-15T08:00:00Z',
    seats_total: 3,
    notes: 'AC available',
  };

  it('requires authentication (no token should fail auth middleware)', async () => {
    // With our mock, auth always passes. We test the validator instead.
    const res = await request(app)
      .post('/api/trips')
      .set('Authorization', 'Bearer test-token')
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.errors).toBeDefined();
  });

  it('rejects missing required fields', async () => {
    const res = await request(app)
      .post('/api/trips')
      .set('Authorization', 'Bearer test-token')
      .send({ from_address: 'Only address' });

    expect(res.status).toBe(400);
    expect(res.body.errors).toBeInstanceOf(Array);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  it('rejects seats_total > 8', async () => {
    const res = await request(app)
      .post('/api/trips')
      .set('Authorization', 'Bearer test-token')
      .send({ ...validTrip, seats_total: 10 });

    expect(res.status).toBe(400);
  });

  it('creates a trip and returns 201 on valid input', async () => {
    const mockTrip = { id: 'trip-1', ...validTrip, seats_available: 3, status: 'open' };
    supabase.from.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: mockTrip, error: null }),
    });

    const res = await request(app)
      .post('/api/trips')
      .set('Authorization', 'Bearer test-token')
      .send(validTrip);

    expect(res.status).toBe(201);
    expect(res.body.trip).toBeDefined();
  });
});

// ── GET /api/trips ─────────────────────────────────────────
describe('GET /api/trips', () => {
  it('returns an array of trips', async () => {
    const mockTrips = [
      { id: 'trip-1', from_address: 'A', to_address: 'B', seats_available: 2, status: 'open' },
    ];
    supabase.from.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      neq: jest.fn().mockReturnThis(),
      gt: jest.fn().mockReturnThis(),
      gte: jest.fn().mockReturnThis(),
      lte: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue({ data: mockTrips, error: null }),
    });

    const res = await request(app)
      .get('/api/trips')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).toBe(200);
    expect(res.body.trips).toBeInstanceOf(Array);
  });
});

// ── GET /api/trips/:id ─────────────────────────────────────
describe('GET /api/trips/:id', () => {
  it('returns 404 for a non-existent trip', async () => {
    supabase.from.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: null, error: { message: 'Not found' } }),
    });

    const res = await request(app)
      .get('/api/trips/non-existent-id')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).toBe(404);
    expect(res.body.error).toBeDefined();
  });

  it('returns trip data for a valid id', async () => {
    const mockTrip = {
      id: 'trip-1',
      from_address: 'A',
      to_address: 'B',
      driver: { id: 'profile-driver-1', full_name: 'Test Driver' },
      requests: [],
    };
    supabase.from.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: mockTrip, error: null }),
    });

    const res = await request(app)
      .get('/api/trips/trip-1')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).toBe(200);
    expect(res.body.trip.id).toBe('trip-1');
  });
});

// ── POST /api/trips/:id/request ────────────────────────────
describe('POST /api/trips/:id/request', () => {
  it('rejects if user role is driver', async () => {
    // auth mock returns driver role – should be rejected
    const res = await request(app)
      .post('/api/trips/trip-1/request')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/Only riders/);
  });
});

// ── GET /api/rider/history ─────────────────────────────────
describe('GET /api/rider/history', () => {
  it('returns paginated history', async () => {
    supabase.from.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      range: jest.fn().mockResolvedValue({ data: [], error: null, count: 0 }),
    });

    const res = await request(app)
      .get('/api/rider/history')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).toBe(200);
    expect(res.body.requests).toBeInstanceOf(Array);
    expect(res.body).toHaveProperty('total');
  });
});

// ── GET /api/notifications ─────────────────────────────────
describe('GET /api/notifications', () => {
  it('returns notification list with unread count', async () => {
    supabase.from.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue({
        data: [{ id: 'n1', message: 'Hello', read: false }],
        error: null,
      }),
    });

    const res = await request(app)
      .get('/api/notifications')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).toBe(200);
    expect(res.body.notifications).toBeInstanceOf(Array);
    expect(res.body).toHaveProperty('unread_count');
  });
});
