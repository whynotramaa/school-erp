import { randomUUID } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { admin, username } from 'better-auth/plugins';
import { account, session, user, verification } from '@/features/accounts/tables';
import { deliver, queueLinkEmail } from '@/features/notifications/service';
import { db } from '@/shared/db';

const baseURL = process.env.APP_URL ?? 'http://localhost:3000';

export const auth = betterAuth({
  baseURL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: 'pg', schema: { user, session, account, verification } }),
  telemetry: { enabled: false },
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 10,
    revokeSessionsOnPasswordReset: true,
    async sendResetPassword({ user: recipient, token }) {
      if (recipient.email.endsWith('.invalid')) return;
      const id = await db.transaction((tx) =>
        queueLinkEmail(tx, {
          kind: 'passwordReset',
          eventKey: `reset/${randomUUID()}`,
          recipient: recipient.email,
          recipientName: recipient.name,
        }),
      );
      await deliver(id, { link: `${baseURL}/reset-password/${token}` });
    },
  },
  user: { additionalFields: { mustChangePassword: { type: 'boolean', input: false, defaultValue: false } } },
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  plugins: [username({ usernameValidator: (name) => /^[a-z0-9-]+$/i.test(name) }), admin({ defaultRole: 'parent' }), nextCookies()],
});
