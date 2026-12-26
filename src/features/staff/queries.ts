import { and, asc, desc, eq, gte, isNull, lte, or } from 'drizzle-orm';
import { subjects } from '@/features/exams/tables';
import { sectionLabel } from '@/features/school/queries';
import { academicYears, classes, sections } from '@/features/school/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { monthEnd, monthStart, today, type AdDate, type BsMonth } from '@/shared/calendar';
import { db } from '@/shared/db';
import { required } from '@/shared/errors';
import { staff, staffAttendance, teacherAssignments } from './tables';

export function listStaff(actor: Actor) {
  requirePermission(actor, 'staff.manage');
  return db.select().from(staff).orderBy(asc(staff.code));
}

const assignmentRows = () =>
  db
    .select({
      id: teacherAssignments.id,
      staffId: teacherAssignments.staffId,
      sectionId: sections.id,
      classId: classes.id,
      className: classes.name,
      sectionName: sections.name,
      subjectId: teacherAssignments.subjectId,
      subjectName: subjects.name,
      bsYear: academicYears.bsYear,
    })
    .from(teacherAssignments)
    .innerJoin(sections, eq(sections.id, teacherAssignments.sectionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .innerJoin(academicYears, eq(academicYears.id, sections.yearId))
    .leftJoin(subjects, eq(subjects.id, teacherAssignments.subjectId));

export async function getStaff(actor: Actor, staffId: string) {
  requirePermission(actor, 'staff.manage');
  const [person] = await db.select().from(staff).where(eq(staff.id, staffId));
  const assignments = await assignmentRows()
    .where(eq(teacherAssignments.staffId, staffId))
    .orderBy(asc(classes.position), asc(sections.name));
  return {
    ...required(person),
    assignments: assignments.map((row) => ({ ...row, label: sectionLabel(row.className, row.sectionName) })),
  };
}

export async function myAssignments(actor: Actor) {
  if (actor.role !== 'teacher') return [];
  const rows = await assignmentRows()
    .where(
      and(
        eq(teacherAssignments.staffId, actor.staffId),
        lte(academicYears.startsOn, today()),
        gte(academicYears.endsOn, today()),
      ),
    )
    .orderBy(asc(classes.position), asc(sections.name));
  return rows.map((row) => ({ ...row, label: sectionLabel(row.className, row.sectionName) }));
}

export async function staffOnDay(actor: Actor, date: AdDate) {
  requirePermission(actor, 'staff.scan');
  return db
    .select({
      id: staff.id,
      code: staff.code,
      name: staff.name,
      position: staff.position,
      arrivedAt: staffAttendance.arrivedAt,
      departedAt: staffAttendance.departedAt,
      dayPart: staffAttendance.dayPart,
    })
    .from(staff)
    .leftJoin(staffAttendance, and(eq(staffAttendance.staffId, staff.id), eq(staffAttendance.date, date)))
    .where(and(lte(staff.startedOn, date), or(isNull(staff.endedOn), gte(staff.endedOn, date))))
    .orderBy(asc(staff.code));
}

export async function staffMonth(actor: Actor, staffId: string, month: BsMonth) {
  requirePermission(actor, 'staff.manage');
  return db
    .select()
    .from(staffAttendance)
    .where(
      and(eq(staffAttendance.staffId, staffId), gte(staffAttendance.date, monthStart(month)), lte(staffAttendance.date, monthEnd(month))),
    )
    .orderBy(desc(staffAttendance.date));
}
