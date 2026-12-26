import { hashPassword } from 'better-auth/crypto';
import { requireEnvironment } from './environment';

requireEnvironment('DATABASE_URL');
const { createUser } = await import('../src/features/accounts/service');
const { user } = await import('../src/features/accounts/tables');
const { accountInput } = await import('../src/features/accounts/input');
const { audit } = await import('../src/shared/audit');
const { db } = await import('../src/shared/db');
const { newPassword } = await import('../src/shared/tokens');

const [email, ...names] = process.argv.slice(2);
const input = accountInput.safeParse({ email, name: names.join(' '), role: 'admin' });

if (!input.success) {
  process.stderr.write('Use: pnpm admin:create <email> <full name>\n');
  process.exitCode = 1;
} else if ((await db.$count(user)) > 0) {
  process.stderr.write('There is already an account. Add more people in Settings, under Accounts.\n');
  process.exitCode = 1;
} else {
  const password = newPassword();
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    const id = await createUser(tx, { ...input.data, passwordHash, mustChangePassword: true });
    await audit(tx, null, { action: 'account.created', entity: 'user', entityId: id, after: input.data });
  });
  process.stdout.write(`Sign in as ${input.data.email} with ${password}\nThe app asks for a new password the first time.\n`);
}
await db.$client.end();
