import { sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { check, index, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { families } from '@/features/families/tables';
import { classes, syncOperations } from '@/features/school/tables';
import { students } from '@/features/students/tables';
import type { ReceiptContent } from '@/features/fees/receipt';
import { adDate, bsMonth, createdAt, id, instant, paisa } from '@/shared/db/columns';

export const feeHeadKinds = ['tuition', 'transport', 'admission', 'exam', 'other', 'previous'] as const;
export const paymentModes = ['cash', 'esewa', 'khalti', 'nmb_qr'] as const;

export const feeHeads = pgTable('fee_heads', {
  id: id(),
  name: text('name').notNull().unique(),
  kind: text('kind', { enum: feeHeadKinds }).notNull(),
});

export const feeRates = pgTable(
  'fee_rates',
  {
    id: id(),
    feeHeadId: uuid('fee_head_id')
      .notNull()
      .references(() => feeHeads.id, { onDelete: 'restrict' }),
    classId: uuid('class_id').references(() => classes.id, { onDelete: 'restrict' }),
    amount: paisa('amount').notNull(),
    effectiveFrom: bsMonth('effective_from').notNull(),
  },
  (table) => [
    unique('fee_rate_unique').on(table.feeHeadId, table.classId, table.effectiveFrom).nullsNotDistinct(),
    check('fee_rate_not_negative', sql`${table.amount} >= 0`),
  ],
);

export const oneOffCharges = pgTable(
  'one_off_charges',
  {
    id: id(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'restrict' }),
    feeHeadId: uuid('fee_head_id')
      .notNull()
      .references(() => feeHeads.id, { onDelete: 'restrict' }),
    amount: paisa('amount').notNull(),
    billingMonth: bsMonth('billing_month').notNull(),
    description: text('description').notNull(),
    createdBy: text('created_by').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    unique('one_off_unique').on(table.studentId, table.feeHeadId, table.billingMonth, table.description),
    check('one_off_positive', sql`${table.amount} > 0`),
  ],
);

export const invoices = pgTable(
  'invoices',
  {
    id: id(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'restrict' }),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'restrict' }),
    billingMonth: bsMonth('billing_month').notNull(),
    className: text('class_name').notNull(),
    previousBalance: paisa('previous_balance').notNull(),
    issuedBy: text('issued_by').notNull(),
    issuedAt: instant('issued_at').notNull().defaultNow(),
  },
  (table) => [
    unique('invoice_month_unique').on(table.studentId, table.billingMonth),
    index('invoice_month_index').on(table.billingMonth),
  ],
);

export const invoiceLines = pgTable(
  'invoice_lines',
  {
    id: id(),
    invoiceId: uuid('invoice_id')
      .notNull()
      .references(() => invoices.id, { onDelete: 'restrict' }),
    feeHeadId: uuid('fee_head_id')
      .notNull()
      .references(() => feeHeads.id, { onDelete: 'restrict' }),
    description: text('description').notNull(),
    amount: paisa('amount').notNull(),
    oneOffChargeId: uuid('one_off_charge_id')
      .unique()
      .references(() => oneOffCharges.id, { onDelete: 'restrict' }),
    waivesLineId: uuid('waives_line_id')
      .unique()
      .references((): AnyPgColumn => invoiceLines.id, { onDelete: 'restrict' }),
  },
  (table) => [index('invoice_line_invoice_index').on(table.invoiceId)],
);

export const payments = pgTable(
  'payments',
  {
    id: id(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'restrict' }),
    amount: paisa('amount').notNull(),
    mode: text('mode', { enum: [...paymentModes, 'opening'] }).notNull(),
    reference: text('reference').notNull().default(''),
    receivedOn: adDate('received_on').notNull(),
    syncOperationId: uuid('sync_operation_id')
      .unique()
      .references(() => syncOperations.id, { onDelete: 'restrict' }),
    postedBy: text('posted_by').notNull(),
    postedAt: instant('posted_at').notNull().defaultNow(),
  },
  (table) => [
    index('payment_family_index').on(table.familyId),
    index('payment_received_index').on(table.receivedOn),
    check('payment_positive', sql`${table.amount} > 0`),
  ],
);

export const paymentAllocations = pgTable(
  'payment_allocations',
  {
    id: id(),
    paymentId: uuid('payment_id')
      .notNull()
      .references(() => payments.id, { onDelete: 'restrict' }),
    invoiceLineId: uuid('invoice_line_id')
      .notNull()
      .references(() => invoiceLines.id, { onDelete: 'restrict' }),
    amount: paisa('amount').notNull(),
    postedAt: instant('posted_at').notNull().defaultNow(),
  },
  (table) => [
    index('allocation_payment_index').on(table.paymentId),
    index('allocation_line_index').on(table.invoiceLineId),
  ],
);

export const reversals = pgTable(
  'reversals',
  {
    id: id(),
    paymentId: uuid('payment_id')
      .unique()
      .references(() => payments.id, { onDelete: 'restrict' }),
    invoiceLineId: uuid('invoice_line_id')
      .unique()
      .references(() => invoiceLines.id, { onDelete: 'restrict' }),
    reason: text('reason').notNull(),
    reversedOn: adDate('reversed_on').notNull(),
    postedBy: text('posted_by').notNull(),
    postedAt: instant('posted_at').notNull().defaultNow(),
  },
  (table) => [check('reversal_one_target', sql`num_nonnulls(${table.paymentId}, ${table.invoiceLineId}) = 1`)],
);

export const ledgerKinds = ['charge', 'waiver', 'payment', 'credit', 'credit_used', 'reversal'] as const;

export const ledgerEntries = pgTable(
  'ledger_entries',
  {
    id: id(),
    studentId: uuid('student_id').references(() => students.id, { onDelete: 'restrict' }),
    familyId: uuid('family_id').references(() => families.id, { onDelete: 'restrict' }),
    amount: paisa('amount').notNull(),
    kind: text('kind', { enum: ledgerKinds }).notNull(),
    invoiceLineId: uuid('invoice_line_id').references(() => invoiceLines.id, { onDelete: 'restrict' }),
    paymentId: uuid('payment_id').references(() => payments.id, { onDelete: 'restrict' }),
    reversalId: uuid('reversal_id').references(() => reversals.id, { onDelete: 'restrict' }),
    description: text('description').notNull(),
    postedBy: text('posted_by').notNull(),
    postedAt: instant('posted_at').notNull().defaultNow(),
  },
  (table) => [
    check('ledger_one_account', sql`num_nonnulls(${table.studentId}, ${table.familyId}) = 1`),
    check('ledger_not_zero', sql`${table.amount} <> 0`),
    index('ledger_student_index').on(table.studentId),
    index('ledger_family_index').on(table.familyId),
  ],
);

export const receipts = pgTable('receipts', {
  id: id(),
  number: text('number').notNull().unique(),
  paymentId: uuid('payment_id')
    .notNull()
    .unique()
    .references(() => payments.id, { onDelete: 'restrict' }),
  content: jsonb('content').$type<ReceiptContent>().notNull(),
  firstPrintedAt: instant('first_printed_at'),
  createdAt: createdAt(),
});
