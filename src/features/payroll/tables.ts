import { sql } from 'drizzle-orm';
import { check, integer, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { paymentModes } from '@/features/fees/tables';
import { staff } from '@/features/staff/tables';
import { adDate, bsMonth, createdAt, id, instant, paisa } from '@/shared/db/columns';

export const salaryAdvances = pgTable(
  'salary_advances',
  {
    id: id(),
    staffId: uuid('staff_id')
      .notNull()
      .references(() => staff.id, { onDelete: 'restrict' }),
    amount: paisa('amount').notNull(),
    paidOn: adDate('paid_on').notNull(),
    mode: text('mode', { enum: paymentModes }).notNull(),
    note: text('note').notNull().default(''),
    recordedBy: text('recorded_by').notNull(),
    createdAt: createdAt(),
  },
  (table) => [check('advance_positive', sql`${table.amount} > 0`)],
);

export const payrollRuns = pgTable('payroll_runs', {
  id: id(),
  billingMonth: bsMonth('billing_month').notNull().unique(),
  status: text('status', { enum: ['draft', 'approved'] })
    .notNull()
    .default('draft'),
  approvedBy: text('approved_by'),
  approvedAt: instant('approved_at'),
  paidOn: adDate('paid_on'),
  createdAt: createdAt(),
});

export const payrollItems = pgTable(
  'payroll_items',
  {
    id: id(),
    runId: uuid('run_id')
      .notNull()
      .references(() => payrollRuns.id, { onDelete: 'cascade' }),
    staffId: uuid('staff_id')
      .notNull()
      .references(() => staff.id, { onDelete: 'restrict' }),
    salary: paisa('salary').notNull(),
    unpaidHalfDays: integer('unpaid_half_days').notNull(),
    absenceDeduction: paisa('absence_deduction').notNull(),
    advanceRecovery: paisa('advance_recovery').notNull(),
    otherDeduction: paisa('other_deduction').notNull(),
    otherNote: text('other_note').notNull().default(''),
    netPay: paisa('net_pay').notNull(),
  },
  (table) => [
    unique('payroll_item_unique').on(table.runId, table.staffId),
    check('net_pay_not_negative', sql`${table.netPay} >= 0`),
  ],
);

export const advanceRecoveries = pgTable('advance_recoveries', {
  id: id(),
  payrollItemId: uuid('payroll_item_id')
    .notNull()
    .references(() => payrollItems.id, { onDelete: 'cascade' }),
  advanceId: uuid('advance_id')
    .notNull()
    .references(() => salaryAdvances.id, { onDelete: 'restrict' }),
  amount: paisa('amount').notNull(),
});
