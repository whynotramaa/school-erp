import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { auditLogs } from '@/features/accounts/tables';
import { childAttendance, getSession, offlineClasses } from '@/features/attendance/queries';
import { correctAttendance } from '@/features/attendance/service';
import { attendanceRecords, attendanceSessions } from '@/features/attendance/tables';
import { decideEmail, deliver, deliverAll, recordWebhook, sweepEmails } from '@/features/notifications/service';
import { notifications } from '@/features/notifications/tables';
import { addHoliday } from '@/features/school/service';
import { listReviews, settleReview, submitEntry } from '@/features/sync/service';
import type { Actor } from '@/shared/access/actor';
import { addDays, today, weekdayOf, type AdDate } from '@/shared/calendar';
import { db } from '@/shared/db';
import { required } from '@/shared/errors';
import { createWorld, fakeEmails, unique, type World } from './world';

let world: World;
let emails: ReturnType<typeof fakeEmails>;

const lastSchoolDay = (() => {
  const yesterday = addDays(today(), -1);
  return weekdayOf(yesterday) === 6 ? addDays(yesterday, -1) : yesterday;
})();

beforeAll(async () => {
  world = await createWorld();
});

beforeEach(() => {
  emails = fakeEmails();
});

type Room = { sectionId: string; teacher: Actor; student: { id: string }; email: string };

async function room(): Promise<Room> {
  const { sectionId } = await world.makeClass(null);
  const email = `parent-${unique()}@test.invalid.example`;
  const student = await world.admit({ sectionId, fatherEmail: email });
  await world.admit({ sectionId });
  return { sectionId, teacher: await world.teacher(sectionId), student, email };
}

const entryFor = async ({ sectionId, teacher }: Room, date: AdDate, absentId: string | null, by = teacher) => {
  const roster = await offlineClasses(by);
  const students = roster.sections.find((section) => section.id === sectionId)?.students ?? [];
  return {
    v: 1 as const,
    id: randomUUID(),
    userId: by.userId,
    recordedAt: new Date(),
    kind: 'attendance' as const,
    payload: {
      sectionId,
      date,
      marks: students.map((student) => ({ studentId: student.id, status: student.id === absentId ? 'absent' : 'present' })),
    },
  };
};

async function submitToday(place: Room, absent = true) {
  const sent = await submitEntry(place.teacher, await entryFor(place, lastSchoolDay, absent ? place.student.id : null));
  expect(sent.result.outcome).toBe('applied');
  const sessionId = required(sent.result.reference);
  await makeSessionToday(sessionId, sent.emailIds);
  await deliverAll(sent.emailIds);
  return { sessionId, emailIds: sent.emailIds };
}

const hourFromNow = () => new Date(Date.now() + 3_600_000);

async function makeSessionToday(sessionId: string, emailIds: string[]) {
  await db
    .update(attendanceSessions)
    .set({ date: today(), syncedAt: new Date() })
    .where(eq(attendanceSessions.id, sessionId));
  for (const id of emailIds) {
    await db.update(notifications).set({ state: 'pending', sendAt: hourFromNow() }).where(eq(notifications.id, id));
  }
}

const correct = (sessionId: string, studentId: string, status: 'present' | 'absent', sendLate = false) =>
  correctAttendance(world.admin, { sessionId, studentId, status, reason: 'Teacher made a mistake', sendLate });

const emailRow = async (id: string) => required((await db.select().from(notifications).where(eq(notifications.id, id)))[0]);

describe('submitting', () => {
  it('saves once when sent five times', async () => {
    const place = await room();
    const entry = await entryFor(place, lastSchoolDay, null);
    const sent = await Promise.all(Array.from({ length: 5 }, () => submitEntry(place.teacher, entry)));
    expect(new Set(sent.map(({ result }) => result.reference)).size).toBe(1);
    const sessions = await db.select().from(attendanceSessions).where(eq(attendanceSessions.sectionId, place.sectionId));
    expect(sessions).toHaveLength(1);
  });

  it('keeps the first of two submissions and lets the Admin apply the other', async () => {
    const place = await room();
    await submitEntry(place.teacher, await entryFor(place, lastSchoolDay, null));
    const second = await entryFor(place, lastSchoolDay, place.student.id, world.admin);
    expect((await submitEntry(world.admin, second)).result.outcome).toBe('needsReview');
    expect((await listReviews(world.admin)).map((review) => review.id)).toContain(second.id);
    await settleReview(world.admin, { operationId: second.id, decision: 'apply', studentId: null, reason: 'Second was right' });
    const [record] = await db.select().from(attendanceRecords).where(eq(attendanceRecords.studentId, place.student.id));
    expect(record?.status).toBe('absent');
    expect((await listReviews(world.admin)).map((review) => review.id)).not.toContain(second.id);
  });

  it('refuses future days, holidays, and other teachers', async () => {
    const place = await room();
    const future = await submitEntry(place.teacher, await entryFor(place, addDays(today(), 1), null));
    expect(future.result.outcome).toBe('rejected');
    const holiday = addDays(lastSchoolDay, -7);
    await addHoliday(world.admin, { date: holiday, name: `Holiday ${unique()}` });
    const closed = await submitEntry(place.teacher, await entryFor(place, holiday, null));
    expect(closed.result.message).toContain('Holiday');
    const outsider = await world.teacher();
    const stolen = await submitEntry(outsider, { ...(await entryFor(place, lastSchoolDay, null)), userId: outsider.userId });
    expect(stolen.result).toMatchObject({ outcome: 'rejected', message: 'Not found.' });
  });

  it('holds emails when attendance syncs on a later day', async () => {
    const place = await room();
    const sent = await submitEntry(place.teacher, await entryFor(place, lastSchoolDay, place.student.id));
    await deliverAll(sent.emailIds);
    expect((await emailRow(required(sent.emailIds[0]))).state).toBe('held');
    expect(emails.all()).toHaveLength(0);
    const id = await decideEmail(world.admin, required(sent.emailIds[0]), 'send');
    await deliver(required(id));
    expect(emails.to(place.email)).toHaveLength(1);
  });
});

describe('the one-hour window', () => {
  it('schedules one email an hour later', async () => {
    const place = await room();
    const { emailIds } = await submitToday(place);
    await deliverAll(emailIds);
    const [email] = emails.to(place.email);
    expect(emails.to(place.email)).toHaveLength(1);
    expect(Math.abs(required(email?.sendAt).getTime() - hourFromNow().getTime())).toBeLessThan(10_000);
  });

  it('cancels the email when the child is corrected in time', async () => {
    const place = await room();
    const { sessionId, emailIds } = await submitToday(place);
    await deliverAll(await correct(sessionId, place.student.id, 'present'));
    expect((await emailRow(required(emailIds[0]))).state).toBe('cancelled');
    expect(emails.to(place.email).map((email) => email.state)).toEqual(['cancelled']);
    const [log] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, sessionId), eq(auditLogs.action, 'attendance.corrected')));
    expect(log).toMatchObject({ reason: 'Teacher made a mistake' });
    expect(log?.before).toContain('absent');
  });

  it('schedules a new email when the child is marked absent again', async () => {
    const place = await room();
    const { sessionId } = await submitToday(place);
    await deliverAll(await correct(sessionId, place.student.id, 'present'));
    await deliverAll(await correct(sessionId, place.student.id, 'absent'));
    expect(emails.to(place.email).map((email) => email.state)).toEqual(['cancelled', 'waiting']);
  });

  it('sends a correction when the first email has gone', async () => {
    const place = await room();
    const { sessionId } = await submitToday(place);
    emails.release();
    await deliverAll(await correct(sessionId, place.student.id, 'present'));
    expect(emails.to(place.email).map((email) => email.subject.startsWith('Correction'))).toEqual([false, true]);
  });

  it('sends at once when a child is marked absent after the hour', async () => {
    const place = await room();
    const { sessionId } = await submitToday(place, false);
    await db
      .update(attendanceSessions)
      .set({ syncedAt: new Date(Date.now() - 2 * 3_600_000) })
      .where(eq(attendanceSessions.id, sessionId));
    await deliverAll(await correct(sessionId, place.student.id, 'absent'));
    expect(emails.to(place.email)).toMatchObject([{ sendAt: null, state: 'sent' }]);
  });
});

describe('when Resend is unreliable', () => {
  it('retries with the same key and sends one email', async () => {
    const place = await room();
    emails.next.send = 'throw';
    const { emailIds } = await submitToday(place);
    emails.next.send = 'accepted';
    await sweepEmails(new Date(Date.now() + 60_000));
    await sweepEmails(new Date(Date.now() + 120_000));
    expect(emails.to(place.email)).toHaveLength(1);
    expect((await emailRow(required(emailIds[0]))).state).toBe('scheduled');
  });

  it('finishes a cancel that timed out', async () => {
    const place = await room();
    const { sessionId, emailIds } = await submitToday(place);
    emails.next.cancel = 'timeout';
    await deliverAll(await correct(sessionId, place.student.id, 'present'));
    expect(await emailRow(required(emailIds[0]))).toMatchObject({ state: 'scheduled', wanted: 'cancel' });
    emails.next.cancel = 'answer';
    await sweepEmails(new Date(Date.now() + 60_000));
    expect((await emailRow(required(emailIds[0]))).state).toBe('cancelled');
  });

  it('cancels an email whose send was never confirmed', async () => {
    const place = await room();
    emails.next.send = 'throw';
    const { sessionId, emailIds } = await submitToday(place);
    emails.next.send = 'accepted';
    await deliverAll(await correct(sessionId, place.student.id, 'present'));
    await sweepEmails(new Date(Date.now() + 60_000));
    expect((await emailRow(required(emailIds[0]))).state).toBe('cancelled');
    expect(emails.to(place.email).map((email) => email.state)).toEqual(['cancelled']);
  });

  it('never retries a refused email after the child is corrected', async () => {
    const place = await room();
    emails.next.send = 'refused';
    const { sessionId, emailIds } = await submitToday(place);
    expect((await emailRow(required(emailIds[0]))).state).toBe('failed');
    await correct(sessionId, place.student.id, 'present');
    await expect(decideEmail(world.admin, required(emailIds[0]), 'send')).rejects.toThrow('already been handled');
  });

  it('delivers once when two requests race', async () => {
    const place = await room();
    const sent = await submitEntry(place.teacher, await entryFor(place, lastSchoolDay, place.student.id));
    await makeSessionToday(required(sent.result.reference), sent.emailIds);
    await Promise.all(Array.from({ length: 5 }, () => deliverAll(sent.emailIds)));
    expect(emails.to(place.email)).toHaveLength(1);
  });

  it('records a bounce and ignores late news', async () => {
    const place = await room();
    const { emailIds } = await submitToday(place);
    const { resendId } = await emailRow(required(emailIds[0]));
    await recordWebhook('email.bounced', required(resendId), new Date());
    await recordWebhook('email.delivered', required(resendId), new Date());
    expect((await emailRow(required(emailIds[0]))).state).toBe('failed');
  });
});

it('parents and teachers see only their own', async () => {
  const place = await room();
  const { sessionId } = await submitToday(place);
  const outsider = await world.teacher();
  await expect(getSession(outsider, sessionId)).rejects.toThrow('Not found');
  expect((await offlineClasses(outsider)).sections).toHaveLength(0);
  await expect(correctAttendance(place.teacher, { sessionId, studentId: place.student.id, status: 'present', reason: 'Self', sendLate: false })).rejects.toThrow('do not have access');
  const other = await world.admit();
  const parent: Actor = { role: 'parent', userId: 'p', familyIds: [other.familyId] };
  await expect(childAttendance(parent, place.student.id, today(), today())).rejects.toThrow('Not found');
  expect(await childAttendance(parent, other.id, today(), today())).toEqual([]);
});
