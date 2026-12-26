const host = process.env.TEST_DATABASE_HOST ?? '127.0.0.1:55432';

export const adminUrl = `postgres://owner:owner@${host}/postgres`;
export const ownerUrl = `postgres://owner:owner@${host}/kyambridge_test`;
export const runtimeUrl = `postgres://app_runtime:app_runtime@${host}/kyambridge_test`;
