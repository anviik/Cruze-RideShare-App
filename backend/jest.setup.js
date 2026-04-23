// Load test environment variables before any tests run
process.env.SUPABASE_URL = 'https://test.supabase.co';
process.env.SUPABASE_SERVICE_KEY = 'test-service-key';
process.env.GOOGLE_MAPS_API_KEY = 'test-maps-key';
process.env.MATCHER_URL = 'http://localhost:8000';
process.env.PORT = '3002';
process.env.NODE_ENV = 'test';
