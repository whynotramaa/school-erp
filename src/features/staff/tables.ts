import { sql } from 'drizzle-orm';
import { index, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { user } from '@/features/accounts/tables';
import { subjects } from '@/features/exams/tables';
import { sections } from '@/features/school/tables';
import { adDate, createdAt, id, instant, paisa } from '@/shared/db/columns';

export const staff = pgTable('staff', {
  id: id(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  position: text('position').notNull(),
  phone: text('phone').notNull().default(''),
  userId: text('user_id')
    .unique()
    .references(() => user.id, { onDelete: 'restrict' }),
  monthlySalary: paisa('monthly_salary').notNull(),
  startedOn: adDate('started_on').notNull(),
  endedOn: adDate('ended_on'),
  cardTokenHash: text('card_token_hash').unique(),
  createdAt: createdAt(),
});

export const teacherAssignments = pgTable(
  'teacher_assignments',
  {
    id: id(),
    staffId: uuid('staff_id')
      .notNull()
      .references(() => staff.id, { onDelete: 'restrict' }),
    sectionId: uuid('section_id')
      .notNull()
      .references(() => sections.id, { onDelete: 'restrict' }),
    subjectId: uuid('subject_id').references(() => subjects.id, { onDelete: 'restrict' }),
  },
  (table) => [
    unique('assignment_unique').on(table.staffId, table.sectionId, table.subjectId).nullsNotDistinct(),
    index('assignment_section_index').on(table.sectionId),
  ],
);

export const dayParts = ['full', 'half', 'absent'] as const;
export const payDecisions = ['undecided', 'paid', 'unpaid'] as const;

export const staffAttendance = pgTable(
  'staff_attendance',
  {
    id: id(),
    staffId: uuid('staff_id')
      .notNull()
      .references(() => staff.id, { onDelete: 'restrict' }),
    date: adDate('date').notNull(),
    arrivedAt: instant('arrived_at'),
    departedAt: instant('departed_at'),
    dayPart: text('day_part', { enum: dayParts }).notNull(),
    payDecision: text('pay_decision', { enum: payDecisions }).notNull().default('undecided'),
    note: text('note').notNull().default(''),
  },
  (table) => [
    unique('staff_attendance_unique').on(table.staffId, table.date),
    index('staff_attendance_open_index').on(table.date).where(sql`${table.payDecision} = 'undecided'`),
  ],
);
