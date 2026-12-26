import { sql } from 'drizzle-orm';
import { check, integer, jsonb, pgTable, primaryKey, text, unique, uuid } from 'drizzle-orm/pg-core';
import { adDate, createdAt, id, instant } from '@/shared/db/columns';

export type GradeBand = { grade: string; minimumPercent: number; point: number };

export const academicYears = pgTable('academic_years', {
  id: id(),
  bsYear: integer('bs_year').notNull().unique(),
  startsOn: adDate('starts_on').notNull(),
  endsOn: adDate('ends_on').notNull(),
});

export const classes = pgTable('classes', {
  id: id(),
  name: text('name').notNull().unique(),
  position: integer('position').notNull().unique(),
});

export const sections = pgTable(
  'sections',
  {
    id: id(),
    yearId: uuid('year_id')
      .notNull()
      .references(() => academicYears.id, { onDelete: 'restrict' }),
    classId: uuid('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
  },
  (table) => [unique('section_name_unique').on(table.yearId, table.classId, table.name)],
);

export const holidays = pgTable('holidays', {
  id: id(),
  date: adDate('date').notNull().unique(),
  name: text('name').notNull(),
});

export const settings = pgTable(
  'settings',
  {
    id: integer('id').primaryKey().default(1),
    schoolName: text('school_name').notNull(),
    address: text('address').notNull(),
    phone: text('phone').notNull().default(''),
    email: text('email').notNull().default(''),
    weeklyHoliday: integer('weekly_holiday').notNull().default(6),
    paidLeaveDays: integer('paid_leave_days').notNull().default(12),
    gradeBands: jsonb('grade_bands').$type<GradeBand[]>().notNull(),
    feeTableApprovedAt: instant('fee_table_approved_at'),
    feeTableApprovedBy: text('fee_table_approved_by'),
  },
  (table) => [check('settings_single_row', sql`${table.id} = 1`)],
);

export const numberCounters = pgTable(
  'number_counters',
  {
    scope: text('scope').notNull(),
    bsYear: integer('bs_year').notNull(),
    lastValue: integer('last_value').notNull(),
  },
  (table) => [primaryKey({ columns: [table.scope, table.bsYear] })],
);

export const syncOutcomes = ['applied', 'needsReview', 'rejected'] as const;

export const syncOperations = pgTable('sync_operations', {
  id: uuid('id').primaryKey(),
  userId: text('user_id').notNull(),
  submittedBy: text('submitted_by').notNull(),
  kind: text('kind', { enum: ['attendance', 'payment'] }).notNull(),
  payload: jsonb('payload').notNull(),
  payloadHash: text('payload_hash').notNull(),
  outcome: text('outcome', { enum: syncOutcomes }).notNull().default('applied'),
  detail: text('detail').notNull().default(''),
  recordedAt: instant('recorded_at').notNull(),
  receivedAt: instant('received_at').notNull().defaultNow(),
  resolvedAt: instant('resolved_at'),
  resolvedBy: text('resolved_by'),
  resolution: text('resolution'),
  createdAt: createdAt(),
});
