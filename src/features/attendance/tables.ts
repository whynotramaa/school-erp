import { index, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { sections } from '@/features/school/tables';
import { students } from '@/features/students/tables';
import { adDate, id, instant } from '@/shared/db/columns';

export const attendanceStatuses = ['present', 'absent'] as const;

export const attendanceSessions = pgTable(
  'attendance_sessions',
  {
    id: id(),
    sectionId: uuid('section_id')
      .notNull()
      .references(() => sections.id, { onDelete: 'restrict' }),
    date: adDate('date').notNull(),
    submittedBy: text('submitted_by').notNull(),
    recordedAt: instant('recorded_at').notNull(),
    syncedAt: instant('synced_at').notNull(),
  },
  (table) => [
    unique('attendance_session_unique').on(table.sectionId, table.date),
    index('attendance_date_index').on(table.date),
  ],
);

export const attendanceRecords = pgTable(
  'attendance_records',
  {
    id: id(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => attendanceSessions.id, { onDelete: 'restrict' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'restrict' }),
    status: text('status', { enum: attendanceStatuses }).notNull(),
  },
  (table) => [
    unique('attendance_record_unique').on(table.sessionId, table.studentId),
    index('attendance_student_index').on(table.studentId),
  ],
);
