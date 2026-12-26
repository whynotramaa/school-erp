import { hashPassword } from 'better-auth/crypto';
import { and, between, eq } from 'drizzle-orm';
import type { z } from 'zod';
import { createUser } from '@/features/accounts/service';
import { recalculateMonth } from '@/features/payroll/service';
import { payrollRuns } from '@/features/payroll/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { audit } from '@/shared/audit';
import { bsMonthOf, instantAt, monthEnd, monthStart, today, type AdDate } from '@/shared/calendar';
import { db, type Tx } from '@/shared/db';
import { DomainError, required } from '@/shared/errors';
import { nextStaffCode } from '@/shared/numbering';
import { hashToken, newPassword, newToken } from '@/shared/tokens';
import type { assignmentInput, decideDaysInput, staffDayInput, staffInput, updateStaffInput } from './input';
import { staff, staffAttendance, teacherAssignments } from './tables';

export async function addStaff(actor: Actor, { teacherAccount, ...details }: z.output<typeof staffInput>) {
  requirePermission(actor, 'staff.manage');
  const password = newPassword();
  const passwordHash = await hashPassword(password);
  return db.transaction(async (tx) => {
    const code = await nextStaffCode(tx);
    const username = code.toLowerCase();
    const userId = teacherAccount
      ? await createUser(tx, {
          name: details.name,
          email: `${username}@staff.invalid`,
          username,
          role: 'teacher',
          passwordHash,
          mustChangePassword: true,
        })
      : null;
    const [row] = await tx.insert(staff).values({ ...details, code, userId }).returning();
    const saved = required(row);
    await audit(tx, actor, { action: 'staff.added', entity: 'staff', entityId: saved.id, after: saved });
    return { id: saved.id, credentials: teacherAccount ? { signInName: code, password } : null };
  });
}

export async function updateStaff(actor: Actor, { staffId, ...details }: z.output<typeof updateStaffInput>) {
  requirePermission(actor, 'staff.manage');
  if (details.endedOn && details.endedOn < details.startedOn) {
    throw new DomainError('The last day must be after the first day.', 'endedOn');
  }
  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(staff).where(eq(staff.id, staffId)).for('update');
    required(before);
    await tx.update(staff).set(details).where(eq(staff.id, staffId));
    await audit(tx, actor, { action: 'staff.changed', entity: 'staff', entityId: staffId, before, after: details });
  });
}

export async function assignTeacher(actor: Actor, input: z.output<typeof assignmentInput>) {
  requirePermission(actor, 'staff.manage');
  await db.transaction(async (tx) => {
    await tx.insert(teacherAssignments).values(input);
    await audit(tx, actor, { action: 'assignment.added', entity: 'staff', entityId: input.staffId, after: input });
  });
}

export async function removeAssignment(actor: Actor, assignmentId: string) {
  requirePermission(actor, 'staff.manage');
  await db.transaction(async (tx) => {
    const [row] = await tx.delete(teacherAssignments).where(eq(teacherAssignments.id, assignmentId)).returning();
    const removed = required(row);
    await audit(tx, actor, { action: 'assignment.removed', entity: 'staff', entityId: removed.staffId, before: removed });
  });
}

export async function issueCard(actor: Actor, staffId: string) {
  requirePermission(actor, 'staff.manage');
  const token = newToken();
  return db.transaction(async (tx) => {
    const [row] = await tx.update(staff).set({ cardTokenHash: hashToken(token) }).where(eq(staff.id, staffId)).returning();
    const { name, code, position } = required(row);
    await audit(tx, actor, { action: 'card.issued', entity: 'staff', entityId: staffId });
    return { token, name, code, position };
  });
}

async function refuseLockedMonth(tx: Tx, date: AdDate) {
  const [run] = await tx.select().from(payrollRuns).where(eq(payrollRuns.billingMonth, bsMonthOf(date))).for('share');
  if (run?.status === 'approved') throw new DomainError('Payroll for that month is approved and locked.', 'date');
}

const repeatScanMinutes = 5;

export async function scanCard(actor: Actor, token: string) {
  requirePermission(actor, 'staff.scan');
  return db.transaction(async (tx) => {
    const [person] = await tx.select().from(staff).where(eq(staff.cardTokenHash, hashToken(token)));
    if (!person) throw new DomainError('This card is not active. Ask the Admin for a new one.', 'token');
    const now = new Date();
    const date = today();
    await refuseLockedMonth(tx, date);
    const [arrived] = await tx
      .insert(staffAttendance)
      .values({ staffId: person.id, date, arrivedAt: now, dayPart: 'full', payDecision: 'paid' })
      .onConflictDoNothing()
      .returning();
    if (arrived) return { name: person.name, kind: 'arrival' as const, at: now };
    const thisDay = and(eq(staffAttendance.staffId, person.id), eq(staffAttendance.date, date));
    const [day] = await tx.select().from(staffAttendance).where(thisDay).for('update');
    const current = required(day);
    if (!current.arrivedAt) {
      await tx.update(staffAttendance).set({ arrivedAt: now, dayPart: 'full', payDecision: 'paid' }).where(thisDay);
      return { name: person.name, kind: 'arrival' as const, at: now };
    }
    if (now.getTime() - current.arrivedAt.getTime() < repeatScanMinutes * 60_000) {
      return { name: person.name, kind: 'arrival' as const, at: current.arrivedAt };
    }
    await tx.update(staffAttendance).set({ departedAt: now }).where(thisDay);
    return { name: person.name, kind: 'departure' as const, at: now };
  });
}

export async function setStaffDay(actor: Actor, input: z.output<typeof staffDayInput>) {
  requirePermission(actor, 'staff.manage');
  if (input.date > today()) throw new DomainError('Choose today or an earlier date.', 'date');
  await db.transaction(async (tx) => {
    await refuseLockedMonth(tx, input.date);
    const values = {
      arrivedAt: input.arrivedAt ? instantAt(input.date, input.arrivedAt) : null,
      departedAt: input.departedAt ? instantAt(input.date, input.departedAt) : null,
      dayPart: input.dayPart,
      payDecision: input.dayPart === 'full' ? ('paid' as const) : input.payDecision,
      note: input.note,
    };
    const day = and(eq(staffAttendance.staffId, input.staffId), eq(staffAttendance.date, input.date));
    const [before] = await tx.select().from(staffAttendance).where(day).for('update');
    await tx
      .insert(staffAttendance)
      .values({ staffId: input.staffId, date: input.date, ...values })
      .onConflictDoUpdate({ target: [staffAttendance.staffId, staffAttendance.date], set: values });
    await recalculateMonth(tx, input.date);
    await audit(tx, actor, { action: 'staff_day.set', entity: 'staff', entityId: input.staffId, before, after: input });
  });
}

export async function decideDays(actor: Actor, { staffId, month, payDecision }: z.output<typeof decideDaysInput>) {
  requirePermission(actor, 'staff.manage');
  await db.transaction(async (tx) => {
    await refuseLockedMonth(tx, monthStart(month));
    const decided = await tx
      .update(staffAttendance)
      .set({ payDecision })
      .where(
        and(
          eq(staffAttendance.payDecision, 'undecided'),
          between(staffAttendance.date, monthStart(month), monthEnd(month)),
          staffId ? eq(staffAttendance.staffId, staffId) : undefined,
        ),
      )
      .returning({ staffId: staffAttendance.staffId, date: staffAttendance.date });
    if (decided.length === 0) throw new DomainError('Every day is already decided. Reload the page.');
    await recalculateMonth(tx, monthStart(month));
    for (const [id, days] of Map.groupBy(decided, (day) => day.staffId)) {
      await audit(tx, actor, { action: 'staff_days.decided', entity: 'staff', entityId: id, after: { payDecision, dates: days.map((day) => day.date) } });
    }
  });
}
