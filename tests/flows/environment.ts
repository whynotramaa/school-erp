const host = process.env.TEST_DATABASE_HOST ?? '127.0.0.1:55432';

export const flowUrl = 'http://localhost:3200';
export const adminUrl = `postgres://owner:owner@${host}/postgres`;

export const flowEnvironment = {
  DATABASE_OWNER_URL: `postgres://owner:owner@${host}/kyambridge_flows`,
  DATABASE_URL: `postgres://app_runtime:app_runtime@${host}/kyambridge_flows`,
  BETTER_AUTH_SECRET: 'flow-secret-that-is-only-used-by-the-tests',
  APP_URL: flowUrl,
  EMAIL_PROVIDER: 'log',
  RESEND_API_KEY: '',
  CLIENT_IP_HEADER: '',
};
