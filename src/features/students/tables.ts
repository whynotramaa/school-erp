import { sql } from 'drizzle-orm';
import { boolean, index, integer, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { families } from '@/features/families/tables';
import { academicYears, sections } from '@/features/school/tables';
import { adDate, createdAt, id } from '@/shared/db/columns';
import { studentStatuses } from './input';

export const students = pgTable(
  'students',
  {
    id: id(),
    code: text('code').notNull().unique(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    fatherName: text('father_name').notNull(),
    motherName: text('mother_name').notNull(),
    parentKey: text('parent_key').notNull(),
    phone: text('phone').notNull().default(''),
    address: text('address').notNull().default(''),
    birthDate: adDate('birth_date'),
    admittedOn: adDate('admitted_on').notNull(),
    status: text('status', { enum: studentStatuses }).notNull().default('active'),
    cardCode: text('card_code').notNull().unique().default(sql`replace(gen_random_uuid()::text, '-', '')`),
    createdAt: createdAt(),
  },
  (table) => [index('student_family_index').on(table.familyId), index('student_parent_index').on(table.parentKey)],
);

export const enrollments = pgTable(
  'enrollments',
  {
    id: id(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'restrict' }),
    yearId: uuid('year_id')
      .notNull()
      .references(() => academicYears.id, { onDelete: 'restrict' }),
    sectionId: uuid('section_id')
      .notNull()
      .references(() => sections.id, { onDelete: 'restrict' }),
    rollNumber: integer('roll_number').notNull(),
    startedOn: adDate('started_on').notNull(),
    endedOn: adDate('ended_on'),
    usesTransport: boolean('uses_transport').notNull().default(false),
  },
  (table) => [
    unique('enrollment_year_unique').on(table.studentId, table.yearId),
    unique('enrollment_roll_unique').on(table.sectionId, table.rollNumber),
  ],
);
