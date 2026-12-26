import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { index, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { user } from '@/features/accounts/tables';
import { students } from '@/features/students/tables';
import { createdAt, id, instant } from '@/shared/db/columns';

export const families = pgTable('families', {
  id: id(),
  name: text('name').notNull(),
  mergedInto: uuid('merged_into').references((): AnyPgColumn => families.id, { onDelete: 'restrict' }),
  createdAt: createdAt(),
});

export const suggestionStatuses = ['pending', 'confirmed', 'rejected'] as const;

export const familySuggestions = pgTable('family_suggestions', {
  id: id(),
  studentId: uuid('student_id')
    .notNull()
    .unique()
    .references((): AnyPgColumn => students.id, { onDelete: 'restrict' }),
  targetFamilyId: uuid('target_family_id')
    .notNull()
    .references(() => families.id, { onDelete: 'restrict' }),
  status: text('status', { enum: suggestionStatuses }).notNull().default('pending'),
  decidedAt: instant('decided_at'),
  decidedBy: text('decided_by'),
  createdAt: createdAt(),
});

export const guardians = pgTable(
  'guardians',
  {
    id: id(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    phone: text('phone').notNull().default(''),
    email: text('email').notNull(),
    userId: text('user_id').references(() => user.id, { onDelete: 'restrict' }),
    createdAt: createdAt(),
  },
  (table) => [
    unique('guardian_email_unique').on(table.familyId, table.email),
    index('guardian_user_index').on(table.userId),
  ],
);

export const guardianInvites = pgTable('guardian_invites', {
  id: id(),
  guardianId: uuid('guardian_id')
    .notNull()
    .references(() => guardians.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: instant('expires_at').notNull(),
  acceptedAt: instant('accepted_at'),
  cancelledAt: instant('cancelled_at'),
  createdBy: text('created_by').notNull(),
  createdAt: createdAt(),
});
