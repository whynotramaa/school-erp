import { and, asc, count, desc, eq, gt, gte, ilike, inArray, isNull, lte, notExists, or, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { guardians } from '@/features/families/tables';
import { currentYear, sectionLabel } from '@/features/school/queries';
import { academicYears, classes, sections } from '@/features/school/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import type { AdDate } from '@/shared/calendar';
import { db, type Executor } from '@/shared/db';
import { required } from '@/shared/errors';
import { enrollments, students } from './tables';

const pageSize = 50;

export type StudentFilter = { search: string; sectionId: string | null; status: 'active' | 'left' | 'graduated'; sort?: string; page: number };

const studentOrders = new Map<string, SQL>([
  ['name', asc(students.name)],
  ['-name', desc(students.name)],
  ['roll', asc(enrollments.rollNumber)],
  ['-roll', desc(enrollments.rollNumber)],
  ['code', asc(students.code)],
  ['-code', desc(students.code)],
]);

export async function listStudents(actor: Actor, yearId: string, filter: StudentFilter) {
  requirePermission(actor, 'students.manage');
  const conditions: (SQL | undefined)[] = [eq(students.status, filter.status)];
  if (filter.search) {
    const pattern = `%${filter.search}%`;
    conditions.push(
      or(ilike(students.name, pattern), ilike(students.code, pattern), ilike(students.phone, pattern), ilike(students.fatherName, pattern)),
    );
  }
  if (filter.sectionId) conditions.push(eq(enrollments.sectionId, filter.sectionId));
  const chosen = studentOrders.get(filter.sort ?? '');
  const from = db
    .select({
      id: students.id,
      code: students.code,
      name: students.name,
      fatherName: students.fatherName,
      phone: students.phone,
      birthDate: students.birthDate,
      rollNumber: enrollments.rollNumber,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(students)
    .leftJoin(enrollments, and(eq(enrollments.studentId, students.id), eq(enrollments.yearId, yearId)))
    .leftJoin(sections, eq(sections.id, enrollments.sectionId))
    .leftJoin(classes, eq(classes.id, sections.classId))
    .where(and(...conditions))
    .orderBy(...(chosen ? [chosen] : []), asc(classes.position), asc(sections.name), asc(enrollments.rollNumber), asc(students.code))
    .limit(pageSize)
    .offset((filter.page - 1) * pageSize);
  const total = db
    .select({ value: count() })
    .from(students)
    .leftJoin(enrollments, and(eq(enrollments.studentId, students.id), eq(enrollments.yearId, yearId)))
    .where(and(...conditions));
  const [rows, [counted]] = await Promise.all([from, total]);
  return { rows, total: counted?.value ?? 0, pages: Math.max(1, Math.ceil((counted?.value ?? 0) / pageSize)) };
}

export async function getStudent(actor: Actor, studentId: string) {
  requirePermission(actor, 'students.manage');
  const [student] = await db.select().from(students).where(eq(students.id, studentId));
  const profile = required(student);
  const history = await db
    .select({
      enrollment: enrollments,
      className: classes.name,
      sectionName: sections.name,
      bsYear: academicYears.bsYear,
    })
    .from(enrollments)
    .innerJoin(sections, eq(sections.id, enrollments.sectionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .innerJoin(academicYears, eq(academicYears.id, enrollments.yearId))
    .where(eq(enrollments.studentId, studentId))
    .orderBy(desc(academicYears.bsYear));
  const parents = await db.select().from(guardians).where(eq(guardians.familyId, profile.familyId));
  return {
    ...profile,
    guardians: parents,
    enrollments: history.map((row) => ({
      ...row.enrollment,
      bsYear: row.bsYear,
      label: sectionLabel(row.className, row.sectionName),
    })),
  };
}

export const rosterOn = (sectionId: string, date: AdDate, executor: Executor = db) =>
  executor
    .select({
      id: students.id,
      code: students.code,
      name: students.name,
      rollNumber: enrollments.rollNumber,
      familyId: students.familyId,
    })
    .from(enrollments)
    .innerJoin(students, eq(students.id, enrollments.studentId))
    .where(
      and(
        eq(enrollments.sectionId, sectionId),
        lte(enrollments.startedOn, date),
        or(isNull(enrollments.endedOn), gte(enrollments.endedOn, date)),
      ),
    )
    .orderBy(asc(enrollments.rollNumber));

export async function exportStudents(actor: Actor, yearId: string) {
  requirePermission(actor, 'students.manage');
  const rows = await db
    .select({
      student: students,
      rollNumber: enrollments.rollNumber,
      usesTransport: enrollments.usesTransport,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(enrollments)
    .innerJoin(students, eq(students.id, enrollments.studentId))
    .innerJoin(sections, eq(sections.id, enrollments.sectionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .where(and(eq(enrollments.yearId, yearId), eq(students.status, 'active')))
    .orderBy(asc(classes.position), asc(sections.name), asc(enrollments.rollNumber));
  const parents = await db.select().from(guardians).orderBy(asc(guardians.createdAt));
  return rows.map((row) => ({
    ...row,
    emails: parents.filter((parent) => parent.familyId === row.student.familyId).map((parent) => ({ name: parent.name, email: parent.email })),
  }));
}

export async function studentsToPromote(actor: Actor, sectionId: string) {
  requirePermission(actor, 'students.manage');
  const later = alias(enrollments, 'later_enrollments');
  return db
    .select({ id: students.id, name: students.name, rollNumber: enrollments.rollNumber })
    .from(enrollments)
    .innerJoin(students, eq(students.id, enrollments.studentId))
    .where(
      and(
        eq(enrollments.sectionId, sectionId),
        isNull(enrollments.endedOn),
        eq(students.status, 'active'),
        notExists(
          db
            .select({ id: later.id })
            .from(later)
            .where(and(eq(later.studentId, enrollments.studentId), gt(later.startedOn, enrollments.startedOn))),
        ),
      ),
    )
    .orderBy(asc(enrollments.rollNumber));
}

export async function ownChildren(actor: Actor) {
  if (actor.role !== 'parent' || actor.familyIds.length === 0) return [];
  const year = await currentYear();
  const rows = await db
    .select({ id: students.id, code: students.code, name: students.name, status: students.status, className: classes.name, sectionName: sections.name })
    .from(students)
    .leftJoin(enrollments, and(eq(enrollments.studentId, students.id), year ? eq(enrollments.yearId, year.id) : sql`false`))
    .leftJoin(sections, eq(sections.id, enrollments.sectionId))
    .leftJoin(classes, eq(classes.id, sections.classId))
    .where(inArray(students.familyId, [...actor.familyIds]))
    .orderBy(asc(students.code));
  return rows.map(({ className, sectionName, ...child }) => ({
    ...child,
    label: className && sectionName ? sectionLabel(className, sectionName) : 'Not enrolled this year',
  }));
}

export async function nextRollNumbers(actor: Actor, sectionIds: readonly string[]): Promise<Record<string, number>> {
  requirePermission(actor, 'students.manage');
  const rows = await db
    .select({ sectionId: enrollments.sectionId, highest: sql<number>`max(${enrollments.rollNumber})::int` })
    .from(enrollments)
    .where(inArray(enrollments.sectionId, [...sectionIds]))
    .groupBy(enrollments.sectionId);
  const highest = new Map(rows.map((row) => [row.sectionId, row.highest]));
  return Object.fromEntries(sectionIds.map((id) => [id, (highest.get(id) ?? 0) + 1]));
}
