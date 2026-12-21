// Set before anything loads .env (dotenv never overrides existing variables),
// so tests can't touch the development database.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://welltrack:welltrack@localhost:5432/welltrack_test?schema=public';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-'.padEnd(48, 'a');
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-'.padEnd(48, 'r');
