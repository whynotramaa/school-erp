import { sql } from 'drizzle-orm';
import { check, customType, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { paymentModes } from '@/features/fees/tables';
import { adDate, createdAt, id, instant, paisa } from '@/shared/db/columns';

const bytes = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });

export const expenseCategories = pgTable('expense_categories', {
  id: id(),
  name: text('name').notNull().unique(),
});

export const expenses = pgTable(
  'expenses',
  {
    id: id(),
    date: adDate('date').notNull(),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => expenseCategories.id, { onDelete: 'restrict' }),
    amount: paisa('amount').notNull(),
    mode: text('mode', { enum: paymentModes }).notNull(),
    note: text('note').notNull().default(''),
    recordedBy: text('recorded_by').notNull(),
    createdAt: createdAt(),
    voidedAt: instant('voided_at'),
    voidReason: text('void_reason'),
  },
  (table) => [index('expense_date_index').on(table.date), check('expense_positive', sql`${table.amount} > 0`)],
);

export const expensePhotos = pgTable('expense_photos', {
  expenseId: uuid('expense_id')
    .primaryKey()
    .references(() => expenses.id, { onDelete: 'restrict' }),
  image: bytes('image').notNull(),
});
