import { randomUUID } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { eq, sql } from 'drizzle-orm';
import type { z } from 'zod';
import type { Actor, Role } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { audit } from '@/shared/audit';
import { db, type Tx } from '@/shared/db';
import { DomainError, required } from '@/shared/errors';
import { newPassword } from '@/shared/tokens';
import type { accountInput } from './input';
import { account, loginAttempts, session, user } from './tables';

type NewUser = {
  name: string;
  email: string;
  role: Role;
  passwordHash: string;
  mustChangePassword: boolean;
  username?: string;
};

export async function createUser(tx: Tx, input: NewUser): Promise<string> {
  const { passwordHash, ...details } = input;
  const id = randomUUID();
  await tx.insert(user).values({ id, ...details, emailVerified: true });
  await tx
    .insert(account)
    .values({ id: randomUUID(), accountId: id, providerId: 'credential', userId: id, password: passwordHash });
  return id;
}

export async function createOfficeAccount(actor: Actor, input: z.output<typeof accountInput>) {
  requirePermission(actor, 'accounts.manage');
  const password = newPassword();
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    const id = await createUser(tx, { ...input, passwordHash, mustChangePassword: true });
    await audit(tx, actor, { action: 'account.created', entity: 'user', entityId: id, after: input });
  });
  return { signInName: input.email, password };
}

export async function resetStaffPassword(actor: Actor, userId: string) {
  requirePermission(actor, 'accounts.manage');
  const password = newPassword();
  const passwordHash = await hashPassword(password);
  return db.transaction(async (tx) => {
    const [person] = await tx.select().from(user).where(eq(user.id, userId)).for('update');
    const { role, username, email } = required(person);
    if (role === 'parent') throw new DomainError('Parents reset their own password by email.');
    if (userId === actor.userId) throw new DomainError('Use Change password for your own account.');
    await tx.update(account).set({ password: passwordHash }).where(eq(account.userId, userId));
    await tx.update(user).set({ mustChangePassword: true }).where(eq(user.id, userId));
    await tx.delete(session).where(eq(session.userId, userId));
    await tx.delete(loginAttempts).where(eq(loginAttempts.accountName, username ?? email));
    await audit(tx, actor, { action: 'account.password_reset', entity: 'user', entityId: userId });
    return { signInName: username ?? email, password };
  });
}

export async function setDisabled(actor: Actor, userId: string, disabled: boolean) {
  requirePermission(actor, 'accounts.manage');
  if (userId === actor.userId) throw new DomainError('You cannot disable your own account.');
  await db.transaction(async (tx) => {
    const [changed] = await tx.update(user).set({ banned: disabled }).where(eq(user.id, userId)).returning();
    required(changed);
    if (disabled) await tx.delete(session).where(eq(session.userId, userId));
    await audit(tx, actor, {
      action: disabled ? 'account.disabled' : 'account.enabled',
      entity: 'user',
      entityId: userId,
    });
  });
}

export async function passwordChanged(userId: string) {
  await db.transaction(async (tx) => {
    await tx.update(user).set({ mustChangePassword: false }).where(eq(user.id, userId));
    await audit(tx, { userId }, { action: 'account.password_changed', entity: 'user', entityId: userId });
  });
}

const lockMinutes = 15;

export async function reserveAttempt(accountName: string, allowed: number): Promise<boolean> {
  const expired = sql`${loginAttempts.windowStartedAt} < now() - make_interval(mins => ${lockMinutes})`;
  const [attempt] = await db
    .insert(loginAttempts)
    .values({ accountName, windowStartedAt: new Date(), failures: 1 })
    .onConflictDoUpdate({
      target: loginAttempts.accountName,
      set: {
        failures: sql`case when ${expired} then 1 else ${loginAttempts.failures} + 1 end`,
        windowStartedAt: sql`case when ${expired} then now() else ${loginAttempts.windowStartedAt} end`,
      },
    })
    .returning();
  return required(attempt).failures <= allowed;
}

export async function clearAttempts(accountName: string) {
  await db.delete(loginAttempts).where(eq(loginAttempts.accountName, accountName));
}
