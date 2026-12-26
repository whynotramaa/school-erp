import { and, asc, eq, inArray, isNull, type SQL } from 'drizzle-orm';
import { currentYear, getSettings, sectionLabel } from '@/features/school/queries';
import { classes, sections } from '@/features/school/tables';
import { myAssignments } from '@/features/staff/queries';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { db } from '@/shared/db';
import { classTheme } from '@/shared/id-card/art';
import type { IdCardContent } from '@/shared/id-card/draw';
import { enrollments, students } from './tables';

async function cardsWhere(condition: SQL): Promise<IdCardContent[]> {
  const [year, { schoolName, phone }] = await Promise.all([currentYear(), getSettings()]);
  if (!year) return [];
  const rows = await db
    .select({ student: students, rollNumber: enrollments.rollNumber, className: classes.name, position: classes.position, sectionName: sections.name })
    .from(students)
    .innerJoin(enrollments, and(eq(enrollments.studentId, students.id), eq(enrollments.yearId, year.id), isNull(enrollments.endedOn)))
    .innerJoin(sections, eq(sections.id, enrollments.sectionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .where(and(condition, eq(students.status, 'active')))
    .orderBy(asc(enrollments.rollNumber));
  return rows.map(({ student, rollNumber, className, sectionName, position }) => ({
    key: student.id,
    schoolName,
    year: String(year.bsYear),
    name: student.name,
    facts: [
      { label: 'Class', value: sectionLabel(className, sectionName).replace(/^Class /, '') },
      { label: 'Roll', value: String(rollNumber) },
      { label: 'ID', value: student.code },
    ],
    note: phone ? `Found? Scan, or call ${phone}` : 'Found this card? Please scan it.',
    qr: `${process.env.APP_URL ?? 'http://localhost:3000'}/c/${student.cardCode}`,
    theme: classTheme(position),
  }));
}

export async function sectionCards(actor: Actor, sectionId: string) {
  requirePermission(actor, 'students.manage');
  return cardsWhere(eq(enrollments.sectionId, sectionId));
}

export async function studentCard(actor: Actor, studentId: string): Promise<IdCardContent | null> {
  const own = actor.role === 'parent' ? inArray(students.familyId, [...actor.familyIds]) : undefined;
  if (!own) requirePermission(actor, 'students.manage');
  const [card] = await cardsWhere(and(eq(students.id, studentId), own) ?? eq(students.id, studentId));
  return card ?? null;
}

type Scan = { kind: 'inactive' } | { kind: 'found' } | { kind: 'open'; path: string } | { kind: 'class'; name: string; code: string; label: string; rollNumber: number };

export async function scanStudentCard(actor: Actor | null, code: string): Promise<Scan> {
  const year = await currentYear();
  const [row] = await db
    .select({ student: students, sectionId: enrollments.sectionId, rollNumber: enrollments.rollNumber })
    .from(students)
    .leftJoin(enrollments, and(eq(enrollments.studentId, students.id), isNull(enrollments.endedOn), year && eq(enrollments.yearId, year.id)))
    .where(and(eq(students.cardCode, code), eq(students.status, 'active')));
  if (!row) return { kind: 'inactive' };
  const { student, sectionId, rollNumber } = row;
  if (actor?.role === 'admin') return { kind: 'open', path: `/students/${student.id}` };
  if (actor?.role === 'accountant') return { kind: 'open', path: `/fees/families/${student.familyId}` };
  if (actor?.role === 'parent' && actor.familyIds.includes(student.familyId)) return { kind: 'open', path: `/children/${student.id}` };
  if (actor?.role === 'teacher') {
    const place = (await myAssignments(actor)).find((mine) => mine.sectionId === sectionId);
    if (place && rollNumber !== null) return { kind: 'class', name: student.name, code: student.code, label: place.label, rollNumber };
  }
  return { kind: 'found' };
}
