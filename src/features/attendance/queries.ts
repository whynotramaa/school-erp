import { and, asc, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { user } from '@/features/accounts/tables';
import { guardians } from '@/features/families/tables';
import { notifications } from '@/features/notifications/tables';
import { currentYear, getSettings, holidayName, listHolidays, listSections, sectionLabel } from '@/features/school/queries';
import { classes, sections } from '@/features/school/tables';
import { myAssignments } from '@/features/staff/queries';
import { rosterOn } from '@/features/students/queries';
import { students } from '@/features/students/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { addDays, today, type AdDate } from '@/shared/calendar';
import { db } from '@/shared/db';
import { notFound, required } from '@/shared/errors';
import type { OfflineClasses } from '@/shared/offline/types';
import { attendanceRecords, attendanceSessions } from './tables';

const offlineDays = 14;

async function reachableSections(actor: Actor) {
  requirePermission(actor, 'attendance.take');
  if (actor.role === 'teacher') {
    const mine = await myAssignments(actor);
    return [...new Map(mine.map((row) => [row.sectionId, { id: row.sectionId, label: row.label }])).values()];
  }
  const year = await currentYear();
  return year ? (await listSections(year.id)).map(({ id, label }) => ({ id, label })) : [];
}

export async function offlineClasses(actor: Actor): Promise<OfflineClasses> {
  const date = today();
  const reachable = await reachableSections(actor);
  const ids = reachable.map((section) => section.id);
  const from = addDays(date, -offlineDays);
  const [rosters, submitted, holidays, { weeklyHoliday }] = await Promise.all([
    Promise.all(ids.map((id) => rosterOn(id, date))),
    ids.length === 0
      ? []
      : db
          .select({ sectionId: attendanceSessions.sectionId, date: attendanceSessions.date })
          .from(attendanceSessions)
          .where(and(inArray(attendanceSessions.sectionId, ids), gte(attendanceSessions.date, from))),
    listHolidays(from, addDays(date, offlineDays)),
    getSettings(),
  ]);
  return {
    userId: actor.userId,
    loadedAt: new Date().toISOString(),
    weeklyHoliday,
    holidays: holidays.map(({ date: day, name }) => ({ date: day, name })),
    sections: reachable.map((section, index) => ({
      ...section,
      submittedDates: submitted.filter((row) => row.sectionId === section.id).map((row) => row.date),
      students: (rosters[index] ?? []).map(({ id, name, rollNumber }) => ({ id, name, rollNumber })),
    })),
  };
}

export async function dayOverview(actor: Actor, date: AdDate) {
  requirePermission(actor, 'attendance.correct');
  const year = await currentYear();
  const all = year ? await listSections(year.id) : [];
  const sessions = await db
    .select({
      id: attendanceSessions.id,
      sectionId: attendanceSessions.sectionId,
      syncedAt: attendanceSessions.syncedAt,
      teacher: user.name,
      present: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'present')::int`,
      absent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'absent')::int`,
    })
    .from(attendanceSessions)
    .innerJoin(user, eq(user.id, attendanceSessions.submittedBy))
    .innerJoin(attendanceRecords, eq(attendanceRecords.sessionId, attendanceSessions.id))
    .where(eq(attendanceSessions.date, date))
    .groupBy(attendanceSessions.id, user.name);
  return {
    holiday: await holidayName(date),
    sections: all.map((section) => ({
      id: section.id,
      label: section.label,
      session: sessions.find((session) => session.sectionId === section.id) ?? null,
    })),
  };
}

export async function getSession(actor: Actor, sessionId: string) {
  requirePermission(actor, 'attendance.take');
  const [row] = await db
    .select({ session: attendanceSessions, className: classes.name, sectionName: sections.name, teacher: user.name })
    .from(attendanceSessions)
    .innerJoin(sections, eq(sections.id, attendanceSessions.sectionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .innerJoin(user, eq(user.id, attendanceSessions.submittedBy))
    .where(eq(attendanceSessions.id, sessionId));
  const { session, className, sectionName, teacher } = required(row);
  if (actor.role === 'teacher') {
    const mine = await myAssignments(actor);
    if (!mine.some((assignment) => assignment.sectionId === session.sectionId)) throw notFound();
  }
  const [roster, records, emails] = await Promise.all([
    rosterOn(session.sectionId, session.date),
    db.select().from(attendanceRecords).where(eq(attendanceRecords.sessionId, sessionId)),
    actor.role === 'admin'
      ? db.select().from(notifications).where(eq(notifications.sessionId, sessionId)).orderBy(asc(notifications.createdAt))
      : [],
  ]);
  return {
    ...session,
    label: sectionLabel(className, sectionName),
    teacher,
    students: roster.map((student) => ({
      id: student.id,
      code: student.code,
      name: student.name,
      rollNumber: student.rollNumber,
      status: records.find((record) => record.studentId === student.id)?.status ?? null,
      emails: emails.filter((email) => email.studentId === student.id),
    })),
  };
}

export async function recentSessions(actor: Actor) {
  const reachable = await reachableSections(actor);
  if (reachable.length === 0) return [];
  const rows = await db
    .select({
      id: attendanceSessions.id,
      sectionId: attendanceSessions.sectionId,
      date: attendanceSessions.date,
      absent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'absent')::int`,
      total: sql<number>`count(*)::int`,
    })
    .from(attendanceSessions)
    .innerJoin(attendanceRecords, eq(attendanceRecords.sessionId, attendanceSessions.id))
    .where(
      inArray(
        attendanceSessions.sectionId,
        reachable.map((section) => section.id),
      ),
    )
    .groupBy(attendanceSessions.id)
    .orderBy(desc(attendanceSessions.date))
    .limit(30);
  return rows.map((row) => ({ ...row, label: reachable.find((section) => section.id === row.sectionId)?.label ?? '' }));
}

export async function absentWithoutEmail(actor: Actor, date: AdDate) {
  requirePermission(actor, 'emails.manage');
  return db
    .select({
      studentId: students.id,
      code: students.code,
      name: students.name,
      phone: students.phone,
      familyId: students.familyId,
    })
    .from(attendanceRecords)
    .innerJoin(attendanceSessions, eq(attendanceSessions.id, attendanceRecords.sessionId))
    .innerJoin(students, eq(students.id, attendanceRecords.studentId))
    .where(
      and(
        eq(attendanceSessions.date, date),
        eq(attendanceRecords.status, 'absent'),
        sql`not exists (select 1 from ${guardians} where ${guardians.familyId} = ${students.familyId})`,
      ),
    )
    .orderBy(asc(students.code));
}

export async function childAttendance(actor: Actor, studentId: string, from: AdDate, to: AdDate) {
  if (actor.role !== 'parent' || actor.familyIds.length === 0) throw notFound();
  const [child] = await db
    .select({ id: students.id })
    .from(students)
    .where(and(eq(students.id, studentId), inArray(students.familyId, [...actor.familyIds])));
  required(child);
  return db
    .select({ date: attendanceSessions.date, status: attendanceRecords.status })
    .from(attendanceRecords)
    .innerJoin(attendanceSessions, eq(attendanceSessions.id, attendanceRecords.sessionId))
    .where(
      and(eq(attendanceRecords.studentId, studentId), gte(attendanceSessions.date, from), lte(attendanceSessions.date, to)),
    )
    .orderBy(desc(attendanceSessions.date));
}
