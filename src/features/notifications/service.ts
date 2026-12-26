import { and, desc, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { guardians } from '@/features/families/tables';
import { settings } from '@/features/school/tables';
import { audit } from '@/shared/audit';
import { requirePermission } from '@/shared/access/permissions';
import type { Actor } from '@/shared/access/actor';
import { dateOf, type AdDate } from '@/shared/calendar';
import { db, type Tx } from '@/shared/db';
import { DomainError, required } from '@/shared/errors';
import { errorCode, logEvent } from '@/shared/log';
import { composeEmail } from './emails';
import { emailProvider } from './provider';
import { keyLifetimeHours, planOnCorrectionToPresent, type NotificationState, type SendPlan } from './rules';
import { notifications, type NotificationContext } from './tables';

const leaseSeconds = 45;
const unreachableDomain = '.invalid';

type Notification = typeof notifications.$inferSelect;

type AbsenceEvent = {
  sessionId: string;
  studentId: string;
  familyId: string;
  studentName: string;
  className: string;
  date: AdDate;
};

export async function queueAbsenceEmails(
  tx: Tx,
  event: AbsenceEvent,
  plan: SendPlan,
  revision = 1,
): Promise<string[]> {
  const recipients = await tx
    .select({ name: guardians.name, email: guardians.email })
    .from(guardians)
    .where(eq(guardians.familyId, event.familyId));
  if (recipients.length === 0) return [];
  const rows = await tx
    .insert(notifications)
    .values(
      recipients.map((recipient) => ({
        eventKey: `absence/${event.sessionId}/${event.studentId}/${revision}`,
        recipient: recipient.email,
        kind: 'absence' as const,
        context: {
          recipientName: recipient.name,
          studentName: event.studentName,
          className: event.className,
          date: event.date,
        },
        sessionId: event.sessionId,
        studentId: event.studentId,
        revision,
        sendAt: plan.sendAt,
        state: plan.state,
      })),
    )
    .onConflictDoNothing()
    .returning({ id: notifications.id });
  return rows.map((row) => row.id);
}

const latestAbsenceEmails = (tx: Tx, sessionId: string, studentId: string) =>
  tx
    .selectDistinctOn([notifications.recipient])
    .from(notifications)
    .where(
      and(
        eq(notifications.sessionId, sessionId),
        eq(notifications.studentId, studentId),
        eq(notifications.kind, 'absence'),
      ),
    )
    .orderBy(notifications.recipient, desc(notifications.revision));

export async function nextAbsenceRevision(tx: Tx, sessionId: string, studentId: string): Promise<number> {
  const rows = await latestAbsenceEmails(tx, sessionId, studentId);
  return 1 + rows.reduce((highest, row) => Math.max(highest, row.revision), 0);
}

async function queueCorrection(tx: Tx, absence: Notification): Promise<string[]> {
  const rows = await tx
    .insert(notifications)
    .values({
      eventKey: absence.eventKey.replace(/^absence/, 'correction'),
      recipient: absence.recipient,
      kind: 'absenceCorrection',
      context: absence.context,
      sessionId: absence.sessionId,
      studentId: absence.studentId,
      revision: absence.revision,
      sendAt: new Date(),
    })
    .onConflictDoNothing()
    .returning({ id: notifications.id });
  return rows.map((row) => row.id);
}

export async function withdrawAbsenceEmails(tx: Tx, sessionId: string, studentId: string): Promise<string[]> {
  const toDeliver: string[] = [];
  for (const { id } of await latestAbsenceEmails(tx, sessionId, studentId)) {
    const [email] = await tx.select().from(notifications).where(eq(notifications.id, id)).for('update');
    if (!email) continue;
    switch (planOnCorrectionToPresent(email.state, email.firstAttemptAt !== null)) {
      case 'cancelNow':
        await tx.update(notifications).set({ wanted: 'cancel', state: 'cancelled' }).where(eq(notifications.id, id));
        break;
      case 'askResendToCancel':
        await tx.update(notifications).set({ wanted: 'cancel' }).where(eq(notifications.id, id));
        toDeliver.push(id);
        break;
      case 'sendCorrection':
        toDeliver.push(...(await queueCorrection(tx, email)));
        break;
      case 'reviewByHand':
      case 'nothing':
        break;
    }
  }
  return toDeliver;
}

export async function queueLinkEmail(
  tx: Tx,
  message: { kind: 'invite' | 'passwordReset'; eventKey: string; recipient: string; recipientName: string },
): Promise<string> {
  if (message.recipient.endsWith(unreachableDomain)) throw new DomainError('This account has no email address.');
  const context: NotificationContext = { recipientName: message.recipientName };
  const [row] = await tx
    .insert(notifications)
    .values({
      eventKey: message.eventKey,
      recipient: message.recipient,
      kind: message.kind,
      context,
      sendAt: new Date(),
    })
    .returning({ id: notifications.id });
  return required(row).id;
}

const disagrees = or(
  and(eq(notifications.wanted, 'send'), eq(notifications.state, 'pending')),
  and(eq(notifications.wanted, 'cancel'), inArray(notifications.state, ['pending', 'scheduled'])),
);

async function claim(id: string, now: Date): Promise<Notification | undefined> {
  const [row] = await db
    .update(notifications)
    .set({ leaseUntil: new Date(now.getTime() + leaseSeconds * 1000) })
    .where(
      and(
        eq(notifications.id, id),
        disagrees,
        or(isNull(notifications.leaseUntil), lt(notifications.leaseUntil, now)),
      ),
    )
    .returning();
  return row;
}

const settle = (id: string, change: Partial<typeof notifications.$inferInsert>) =>
  db
    .update(notifications)
    .set({ ...change, leaseUntil: null })
    .where(eq(notifications.id, id))
    .returning();

const postpone = (id: string, now: Date, message: string) =>
  db
    .update(notifications)
    .set({ lastError: message, leaseUntil: new Date(now.getTime() + leaseSeconds * 1000) })
    .where(eq(notifications.id, id));

async function startAttempt(id: string, now: Date): Promise<boolean> {
  const started = await db
    .update(notifications)
    .set({ firstAttemptAt: now })
    .where(and(eq(notifications.id, id), eq(notifications.state, 'pending'), eq(notifications.wanted, 'send')))
    .returning({ id: notifications.id });
  if (started.length === 0) await settle(id, {});
  return started.length > 0;
}

async function sendPending(email: Notification, now: Date, link: string | undefined): Promise<boolean> {
  const attempted = email.firstAttemptAt !== null;
  const carriesLink = email.kind === 'invite' || email.kind === 'passwordReset';
  if (carriesLink && !link) {
    await settle(email.id, { state: 'failed', lastError: 'The link was not sent. Send a new one.' });
    return false;
  }
  if (email.kind === 'absence' && !attempted && dateOf(now) > dateOf(email.sendAt)) {
    await settle(email.id, { state: 'held' });
    return false;
  }
  const keyExpired =
    email.firstAttemptAt !== null && now.getTime() - email.firstAttemptAt.getTime() > keyLifetimeHours * 3_600_000;
  const tooLateToCancel = email.wanted === 'cancel' && email.sendAt <= now;
  if (keyExpired || tooLateToCancel) {
    await settle(email.id, { state: 'unknown', lastError: 'Resend did not confirm this email.' });
    return false;
  }
  if (!attempted && !(await startAttempt(email.id, now))) return true;
  const [school] = await db.select().from(settings);
  const message = await composeEmail(email, required(school), link);
  const sendAt = email.sendAt > (email.firstAttemptAt ?? now) ? email.sendAt : null;
  const outcome = await emailProvider().send(message, { key: `${email.id}/${email.attempt}`, sendAt });
  switch (outcome.kind) {
    case 'accepted':
      await settle(email.id, {
        state: sendAt ? 'scheduled' : 'sent',
        resendId: outcome.id,
        sentAt: sendAt ? null : now,
        lastError: null,
      });
      return true;
    case 'refused':
      await settle(email.id, { state: 'failed', lastError: outcome.message });
      return false;
    case 'keyReused':
      await settle(email.id, { state: 'unknown', lastError: 'Resend did not confirm this email.' });
      return false;
    case 'noAnswer':
      await postpone(email.id, now, outcome.message);
      return false;
  }
}

async function markSentAfterRefusedCancel(email: Notification, now: Date): Promise<void> {
  const corrections = await db.transaction(async (tx) => {
    await tx
      .update(notifications)
      .set({ state: 'sent', sentAt: now, leaseUntil: null })
      .where(eq(notifications.id, email.id));
    return email.kind === 'absence' ? queueCorrection(tx, email) : [];
  });
  await deliverAll(corrections);
}

async function cancelScheduled(email: Notification, now: Date): Promise<void> {
  const resendId = required(email.resendId);
  const answer = await emailProvider().cancel(resendId);
  const state = answer === 'refused' ? await emailProvider().lookup(resendId) : answer;
  if (state === 'cancelled') await settle(email.id, { state: 'cancelled', lastError: null });
  else if (state === 'failed') await settle(email.id, { state: 'cancelled' });
  else if (state === 'sent') await markSentAfterRefusedCancel(email, now);
  else await postpone(email.id, now, 'Resend has not confirmed the cancel.');
}

export async function deliver(id: string, options: { link?: string; now?: Date } = {}): Promise<void> {
  const now = options.now ?? new Date();
  for (let step = 0; step < 3; step += 1) {
    const email = await claim(id, now);
    if (!email) return;
    try {
      if (email.state === 'scheduled') return await cancelScheduled(email, now);
      if (email.wanted === 'cancel' && email.firstAttemptAt === null) {
        await settle(id, { state: 'cancelled' });
        return;
      }
      if (!(await sendPending(email, now, options.link))) return;
    } catch (error) {
      logEvent('email.delivery_error', { id, code: errorCode(error) });
      await postpone(id, now, 'Resend did not answer.');
      return;
    }
  }
}

export async function deliverAll(ids: readonly string[]): Promise<void> {
  for (const id of ids) await deliver(id);
}

const refreshBatch = 20;

async function refreshOverdue(now: Date): Promise<void> {
  const overdue = await db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.state, 'scheduled'),
        eq(notifications.wanted, 'send'),
        lt(notifications.sendAt, new Date(now.getTime() - 5 * 60_000)),
        or(isNull(notifications.leaseUntil), lt(notifications.leaseUntil, now)),
      ),
    )
    .limit(refreshBatch);
  for (const email of overdue) {
    const state = email.resendId ? await emailProvider().lookup(email.resendId) : 'noAnswer';
    if (state === 'sent') await settle(email.id, { state: 'sent', sentAt: email.sendAt });
    else if (state === 'failed') await settle(email.id, { state: 'failed', lastError: 'The email was not delivered.' });
    else if (state === 'cancelled') await settle(email.id, { state: 'cancelled' });
    else {
      await db
        .update(notifications)
        .set({ leaseUntil: new Date(now.getTime() + 30 * 60_000) })
        .where(eq(notifications.id, email.id));
    }
  }
}

export async function sweepEmails(now = new Date()): Promise<void> {
  const open = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(disagrees, or(isNull(notifications.leaseUntil), lt(notifications.leaseUntil, now))))
    .orderBy(notifications.sendAt)
    .limit(100);
  for (const { id } of open) await deliver(id, { now });
  await refreshOverdue(now);
}

const sweepInterval = 60_000;
let lastSweep = 0;

export async function sweepIfDue(): Promise<void> {
  if (Date.now() - lastSweep < sweepInterval) return;
  lastSweep = Date.now();
  try {
    await sweepEmails();
  } catch (error) {
    logEvent('email.sweep_error', { code: errorCode(error) });
  }
}

const webhookStates: Record<string, NotificationState> = {
  'email.bounced': 'failed',
  'email.delivered': 'sent',
  'email.failed': 'failed',
  'email.sent': 'sent',
  'email.suppressed': 'failed',
};

export async function recordWebhook(type: string, resendId: string, at: Date): Promise<void> {
  const state = webhookStates[type];
  if (!state) return;
  const allowedBefore: NotificationState[] = state === 'sent' ? ['scheduled', 'unknown'] : ['scheduled', 'sent'];
  const corrections = await db.transaction(async (tx) => {
    const [email] = await tx
      .update(notifications)
      .set(state === 'sent' ? { state, sentAt: at } : { state, lastError: 'The email was not delivered.' })
      .where(and(eq(notifications.resendId, resendId), inArray(notifications.state, allowedBefore)))
      .returning();
    const needsCorrection = email?.wanted === 'cancel' && state === 'sent' && email.kind === 'absence';
    return needsCorrection ? queueCorrection(tx, email) : [];
  });
  await deliverAll(corrections);
}

export type EmailDecision = 'send' | 'cancel';

export async function decideEmail(actor: Actor, id: string, decision: EmailDecision): Promise<string | null> {
  requirePermission(actor, 'emails.manage');
  return db.transaction(async (tx) => {
    const [email] = await tx.select().from(notifications).where(eq(notifications.id, id)).for('update');
    const { state, kind, attempt, sendAt } = required(email);
    if (state !== 'held' && state !== 'failed' && state !== 'unknown') {
      throw new DomainError('This email has already been handled.');
    }
    if (decision === 'send' && (kind === 'invite' || kind === 'passwordReset')) {
      throw new DomainError('Send a new link from the family or account page.');
    }
    await audit(tx, actor, {
      action: decision === 'send' ? 'email.approved' : 'email.cancelled',
      entity: 'notification',
      entityId: id,
      before: { state },
    });
    if (decision === 'cancel') {
      await tx.update(notifications).set({ wanted: 'cancel', state: 'cancelled' }).where(eq(notifications.id, id));
      return null;
    }
    const now = new Date();
    await tx
      .update(notifications)
      .set({
        wanted: 'send',
        state: 'pending',
        attempt: state === 'held' ? attempt : attempt + 1,
        firstAttemptAt: null,
        leaseUntil: null,
        lastError: null,
        resendId: null,
        sendAt: sendAt > now ? sendAt : now,
      })
      .where(eq(notifications.id, id));
    return id;
  });
}

export const emailsCountedToday = sql<number>`count(*) filter (
  where ${notifications.state} in ('scheduled', 'sent')
  and (coalesce(${notifications.sentAt}, ${notifications.sendAt}) at time zone 'UTC')::date = (now() at time zone 'UTC')::date
)::int`;
