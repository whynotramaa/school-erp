import { sql } from 'drizzle-orm';
import { index, integer, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { attendanceSessions } from '@/features/attendance/tables';
import { students } from '@/features/students/tables';
import { createdAt, id, instant } from '@/shared/db/columns';

export const notificationKinds = ['absence', 'absenceCorrection', 'invite', 'passwordReset'] as const;
export const notificationStates = [
  'pending',
  'held',
  'scheduled',
  'sent',
  'cancelled',
  'failed',
  'unknown',
] as const;

export type NotificationContext = {
  recipientName: string;
  studentName?: string;
  className?: string;
  date?: string;
};

export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    eventKey: text('event_key').notNull(),
    recipient: text('recipient').notNull(),
    kind: text('kind', { enum: notificationKinds }).notNull(),
    context: jsonb('context').$type<NotificationContext>().notNull(),
    sessionId: uuid('session_id').references(() => attendanceSessions.id, { onDelete: 'restrict' }),
    studentId: uuid('student_id').references(() => students.id, { onDelete: 'restrict' }),
    revision: integer('revision').notNull().default(1),
    sendAt: instant('send_at').notNull(),
    wanted: text('wanted', { enum: ['send', 'cancel'] })
      .notNull()
      .default('send'),
    state: text('state', { enum: notificationStates }).notNull().default('pending'),
    resendId: text('resend_id').unique(),
    attempt: integer('attempt').notNull().default(1),
    firstAttemptAt: instant('first_attempt_at'),
    leaseUntil: instant('lease_until'),
    lastError: text('last_error'),
    sentAt: instant('sent_at'),
    createdAt: createdAt(),
  },
  (table) => [
    unique('notification_event_unique').on(table.eventKey, table.recipient),
    index('notification_open_index')
      .on(table.sendAt)
      .where(sql`${table.state} in ('pending', 'scheduled')`),
    index('notification_session_index').on(table.sessionId, table.studentId),
  ],
);
