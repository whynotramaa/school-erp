import { runtimeUrl } from './database';

process.env.DATABASE_URL = runtimeUrl;
process.env.BETTER_AUTH_SECRET = 'test-secret-that-is-only-used-by-the-tests';
process.env.APP_URL = 'http://localhost:3000';
