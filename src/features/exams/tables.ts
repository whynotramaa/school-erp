import { sql } from 'drizzle-orm';
import { check, index, integer, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import type { ReportCardContent } from '@/features/exams/report-card';
import { academicYears, classes, sections } from '@/features/school/tables';
import { students } from '@/features/students/tables';
import { adDate, id, instant } from '@/shared/db/columns';

export const examTerms = pgTable(
  'exam_terms',
  {
    id: id(),
    yearId: uuid('year_id')
      .notNull()
      .references(() => academicYears.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    startsOn: adDate('starts_on').notNull(),
    endsOn: adDate('ends_on').notNull(),
  },
  (table) => [unique('exam_term_unique').on(table.yearId, table.name)],
);

export const subjects = pgTable('subjects', {
  id: id(),
  name: text('name').notNull().unique(),
});

export const examSubjects = pgTable(
  'exam_subjects',
  {
    id: id(),
    termId: uuid('term_id')
      .notNull()
      .references(() => examTerms.id, { onDelete: 'restrict' }),
    classId: uuid('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'restrict' }),
    subjectId: uuid('subject_id')
      .notNull()
      .references(() => subjects.id, { onDelete: 'restrict' }),
    theoryFull: integer('theory_full').notNull(),
    theoryPass: integer('theory_pass').notNull(),
    practicalFull: integer('practical_full').notNull().default(0),
    practicalPass: integer('practical_pass').notNull().default(0),
  },
  (table) => [
    unique('exam_subject_unique').on(table.termId, table.classId, table.subjectId),
    check('theory_marks_valid', sql`${table.theoryFull} > 0 and ${table.theoryPass} between 0 and ${table.theoryFull}`),
    check('practical_marks_valid', sql`${table.practicalPass} between 0 and ${table.practicalFull}`),
  ],
);

export const markComponents = ['theory', 'practical'] as const;

export const marks = pgTable(
  'marks',
  {
    id: id(),
    examSubjectId: uuid('exam_subject_id')
      .notNull()
      .references(() => examSubjects.id, { onDelete: 'restrict' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'restrict' }),
    component: text('component', { enum: markComponents }).notNull(),
    kind: text('kind', { enum: ['scored', 'absent'] }).notNull(),
    hundredths: integer('hundredths'),
  },
  (table) => [
    unique('mark_unique').on(table.examSubjectId, table.studentId, table.component),
    check('mark_score_matches_kind', sql`(${table.kind} = 'scored') = (${table.hundredths} is not null)`),
  ],
);

export const markSheets = pgTable(
  'mark_sheets',
  {
    id: id(),
    examSubjectId: uuid('exam_subject_id')
      .notNull()
      .references(() => examSubjects.id, { onDelete: 'restrict' }),
    sectionId: uuid('section_id')
      .notNull()
      .references(() => sections.id, { onDelete: 'restrict' }),
    status: text('status', { enum: ['draft', 'submitted'] })
      .notNull()
      .default('draft'),
    submittedBy: text('submitted_by'),
    submittedAt: instant('submitted_at'),
  },
  (table) => [unique('mark_sheet_unique').on(table.examSubjectId, table.sectionId)],
);

export const reportCards = pgTable(
  'report_cards',
  {
    id: id(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'restrict' }),
    termId: uuid('term_id')
      .notNull()
      .references(() => examTerms.id, { onDelete: 'restrict' }),
    classId: uuid('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'restrict' }),
    version: integer('version').notNull(),
    content: jsonb('content').$type<ReportCardContent>().notNull(),
    publishedBy: text('published_by').notNull(),
    publishedAt: instant('published_at').notNull().defaultNow(),
  },
  (table) => [
    unique('report_card_unique').on(table.studentId, table.termId, table.version),
    index('report_card_term_index').on(table.termId, table.classId),
  ],
);
