import { and, desc, eq, inArray, notInArray, type SQL } from 'drizzle-orm';
import { students } from '@/features/students/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { db } from '@/shared/db';
import type { NotificationState } from './rules';
import { emailsCountedToday } from './service';
import { notifications } from './tables';

const needsDecision: NotificationState[] = ['held', 'failed', 'unknown'];

export const emailViews = ['waiting', 'scheduled', 'sent', 'cancelled'] as const;
export type EmailView = (typeof emailViews)[number];

const statesOf: Record<EmailView, NotificationState[]> = {
  waiting: needsDecision,
  scheduled: ['pending', 'scheduled'],
  sent: ['sent'],
  cancelled: ['cancelled'],
};

const pageSize = 50;

export async function listEmails(actor: Actor, view: EmailView, page: number) {
  requirePermission(actor, 'emails.manage');
  const condition: SQL = inArray(notifications.state, statesOf[view]);
  const rows = await db
    .select({
      id: notifications.id,
      kind: notifications.kind,
      recipient: notifications.recipient,
      context: notifications.context,
      state: notifications.state,
      sendAt: notifications.sendAt,
      sentAt: notifications.sentAt,
      lastError: notifications.lastError,
      studentCode: students.code,
    })
    .from(notifications)
    .leftJoin(students, eq(students.id, notifications.studentId))
    .where(condition)
    .orderBy(desc(notifications.sendAt))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);
  return { rows: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}

export async function emailSummary(actor: Actor) {
  requirePermission(actor, 'emails.manage');
  const [counted] = await db.select({ today: emailsCountedToday }).from(notifications);
  const undecided = await db.$count(
    notifications,
    and(inArray(notifications.state, needsDecision), notInArray(notifications.kind, ['invite', 'passwordReset'])),
  );
  return { today: counted?.today ?? 0, undecided };
}
