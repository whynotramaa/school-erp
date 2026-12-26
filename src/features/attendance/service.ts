import { and, eq } from 'drizzle-orm';
import type { z } from 'zod';
import { nextAbsenceRevision, queueAbsenceEmails, withdrawAbsenceEmails } from '@/features/notifications/service';
import { planOnCorrectionToAbsent, planOnSync } from '@/features/notifications/rules';
import { holidayName, sectionLabel } from '@/features/school/queries';
import { academicYears, classes, sections } from '@/features/school/tables';
import { teacherAssignments } from '@/features/staff/tables';
import { rosterOn } from '@/features/students/queries';
import { students } from '@/features/students/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { audit } from '@/shared/audit';
import { today } from '@/shared/calendar';
import { db, type Tx } from '@/shared/db';
import { DomainError, notFound, required } from '@/shared/errors';
import type { AttendanceInput, correctionInput } from './input';
import { attendanceRecords, attendanceSessions } from './tables';

async function requireAssignment(tx: Tx, actor: Actor, sectionId: string) {
  requirePermission(actor, 'attendance.take');
  if (actor.role !== 'teacher') return;
  const assigned = await tx
    .select({ id: teacherAssignments.id })
    .from(teacherAssignments)
    .where(and(eq(teacherAssignments.sectionId, sectionId), eq(teacherAssignments.staffId, actor.staffId)))
    .limit(1);
  if (assigned.length === 0) throw notFound();
}

async function describeSection(tx: Tx, sectionId: string) {
  const [row] = await tx
    .select({ className: classes.name, name: sections.name, startsOn: academicYears.startsOn, endsOn: academicYears.endsOn })
    .from(sections)
    .innerJoin(classes, eq(classes.id, sections.classId))
    .innerJoin(academicYears, eq(academicYears.id, sections.yearId))
    .where(eq(sections.id, sectionId));
  const section = required(row);
  return { ...section, label: sectionLabel(section.className, section.name) };
}

export type AttendanceOutcome =
  | { kind: 'saved'; sessionId: string; emailIds: string[]; missing: string[] }
  | { kind: 'alreadySubmitted' };

export async function saveAttendance(
  tx: Tx,
  actor: Actor,
  input: AttendanceInput,
  recordedAt: Date,
): Promise<AttendanceOutcome> {
  await requireAssignment(tx, actor, input.sectionId);
  const section = await describeSection(tx, input.sectionId);
  if (input.date > today()) throw new DomainError('Attendance cannot be taken for a future day.');
  if (input.date < section.startsOn || input.date > section.endsOn) {
    throw new DomainError('That day is outside this school year.');
  }
  const holiday = await holidayName(input.date, tx);
  if (holiday) throw new DomainError(`That day is ${holiday}.`);
  const roster = await rosterOn(input.sectionId, input.date, tx);
  const statuses = new Map(input.marks.map((mark) => [mark.studentId, mark.status]));
  const listed = roster.filter((student) => statuses.has(student.id));
  if (listed.length === 0) throw new DomainError('None of these students are in this class.');

  const syncedAt = new Date();
  const [session] = await tx
    .insert(attendanceSessions)
    .values({ sectionId: input.sectionId, date: input.date, submittedBy: actor.userId, recordedAt, syncedAt })
    .onConflictDoNothing()
    .returning();
  if (!session) return { kind: 'alreadySubmitted' };
  await tx.insert(attendanceRecords).values(
    listed.map((student) => ({
      sessionId: session.id,
      studentId: student.id,
      status: statuses.get(student.id) ?? 'present',
    })),
  );
  const absent = listed.filter((student) => statuses.get(student.id) === 'absent');
  const plan = planOnSync(input.date, syncedAt);
  const emailIds: string[] = [];
  for (const student of absent) {
    const event = {
      sessionId: session.id,
      studentId: student.id,
      familyId: student.familyId,
      studentName: student.name,
      className: section.label,
      date: input.date,
    };
    emailIds.push(...(await queueAbsenceEmails(tx, event, plan)));
  }
  await audit(tx, actor, {
    action: 'attendance.submitted',
    entity: 'attendance',
    entityId: session.id,
    after: { sectionId: input.sectionId, date: input.date, present: listed.length - absent.length, absent: absent.length },
  });
  return {
    kind: 'saved',
    sessionId: session.id,
    emailIds,
    missing: roster.filter((student) => !statuses.has(student.id)).map((student) => student.id),
  };
}

export async function correctAttendance(
  actor: Actor,
  { sessionId, studentId, status, reason, sendLate }: z.output<typeof correctionInput>,
): Promise<string[]> {
  requirePermission(actor, 'attendance.correct');
  return db.transaction(async (tx) => {
    const [session] = await tx.select().from(attendanceSessions).where(eq(attendanceSessions.id, sessionId)).for('update');
    const { date, syncedAt, sectionId } = required(session);
    const record = and(eq(attendanceRecords.sessionId, sessionId), eq(attendanceRecords.studentId, studentId));
    const [before] = await tx.select().from(attendanceRecords).where(record);
    if (before?.status === status) throw new DomainError(`This child is already marked ${status}.`);
    if (!before) {
      const roster = await rosterOn(sectionId, date, tx);
      if (!roster.some((student) => student.id === studentId)) throw notFound();
    }
    await tx
      .insert(attendanceRecords)
      .values({ sessionId, studentId, status })
      .onConflictDoUpdate({ target: [attendanceRecords.sessionId, attendanceRecords.studentId], set: { status } });
    await audit(tx, actor, {
      action: 'attendance.corrected',
      entity: 'attendance',
      entityId: sessionId,
      before: { studentId, status: before?.status ?? null },
      after: { studentId, status },
      reason,
    });
    if (status === 'present') return withdrawAbsenceEmails(tx, sessionId, studentId);
    const [student] = await tx.select().from(students).where(eq(students.id, studentId));
    const { familyId, name } = required(student);
    const section = await describeSection(tx, sectionId);
    return queueAbsenceEmails(
      tx,
      { sessionId, studentId, familyId, studentName: name, className: section.label, date },
      planOnCorrectionToAbsent(date, syncedAt, new Date(), sendLate),
      await nextAbsenceRevision(tx, sessionId, studentId),
    );
  });
}
