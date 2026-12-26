import { and, asc, desc, eq, gte, inArray, isNull, lte, notInArray, or, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { getSettings, listHolidays, yearOn } from '@/features/school/queries';
import { staff, staffAttendance } from '@/features/staff/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { audit } from '@/shared/audit';
import {
  addDays,
  bsMonthOf,
  datesBetween,
  formatMonth,
  monthEnd,
  monthStart,
  today,
  type AdDate,
  type BsMonth,
} from '@/shared/calendar';
import { db, type Executor, type Tx } from '@/shared/db';
import { DomainError, required } from '@/shared/errors';
import { add, formatMoney, paisa, zero } from '@/shared/money';
import type { advanceInput, itemInput } from './input';
import { absenceDeduction, netPay, recoverAdvances, unpaidHalfDays, workingDays, type OpenAdvance } from './rules';
import { advanceRecoveries, payrollItems, payrollRuns, salaryAdvances } from './tables';

const employedDuring = (month: BsMonth) =>
  and(lte(staff.startedOn, monthEnd(month)), or(isNull(staff.endedOn), gte(staff.endedOn, monthStart(month))));

async function openAdvances(executor: Executor, staffId: string): Promise<OpenAdvance[]> {
  const rows = await executor
    .select({
      id: salaryAdvances.id,
      amount: salaryAdvances.amount,
      recovered: sql<string>`coalesce(sum(${advanceRecoveries.amount}), 0)`,
    })
    .from(salaryAdvances)
    .leftJoin(advanceRecoveries, eq(advanceRecoveries.advanceId, salaryAdvances.id))
    .where(eq(salaryAdvances.staffId, staffId))
    .groupBy(salaryAdvances.id)
    .orderBy(asc(salaryAdvances.paidOn), asc(salaryAdvances.createdAt));
  return rows
    .map((row) => ({ id: row.id, remaining: paisa(row.amount - Number(row.recovered)) }))
    .filter((advance) => advance.remaining > 0);
}

const owed = (advances: readonly OpenAdvance[]) => add(...advances.map((advance) => advance.remaining));

async function addUndecidedDays(tx: Tx, month: BsMonth) {
  const from = monthStart(month);
  const yesterday = addDays(today(), -1);
  const to = monthEnd(month) < yesterday ? monthEnd(month) : yesterday;
  if (to < from) return;
  const { weeklyHoliday } = await getSettings(tx);
  const closed = await listHolidays(from, to, tx);
  const holidayDates = new Set(closed.map((holiday) => holiday.date));
  const people = await tx.select().from(staff).where(employedDuring(month));
  const rows = people.flatMap((person) =>
    workingDays(datesBetween(from, to), weeklyHoliday, holidayDates, person).map((date) => ({
      staffId: person.id,
      date,
      dayPart: 'absent' as const,
    })),
  );
  if (rows.length > 0) await tx.insert(staffAttendance).values(rows).onConflictDoNothing();
}

async function recalculate(tx: Tx, run: { id: string; billingMonth: BsMonth }) {
  const month = run.billingMonth;
  await addUndecidedDays(tx, month);
  const people = await tx.select().from(staff).where(employedDuring(month));
  const days = await tx
    .select()
    .from(staffAttendance)
    .where(and(gte(staffAttendance.date, monthStart(month)), lte(staffAttendance.date, monthEnd(month))));
  const existing = await tx.select().from(payrollItems).where(eq(payrollItems.runId, run.id));
  const ids = people.map((person) => person.id);
  await tx
    .delete(payrollItems)
    .where(and(eq(payrollItems.runId, run.id), ids.length > 0 ? notInArray(payrollItems.staffId, ids) : undefined));
  for (const person of people) {
    const before = existing.find((item) => item.staffId === person.id);
    const halfDays = unpaidHalfDays(days.filter((day) => day.staffId === person.id));
    const absence = absenceDeduction(person.monthlySalary, halfDays);
    const advance = before?.advanceRecovery ?? zero;
    const other = before?.otherDeduction ?? zero;
    const net = netPay({ salary: person.monthlySalary, absence, advance, other });
    if (net < 0) throw new DomainError(`The deductions for ${person.name} are more than the salary.`);
    const values = {
      salary: person.monthlySalary,
      unpaidHalfDays: halfDays,
      absenceDeduction: absence,
      advanceRecovery: advance,
      otherDeduction: other,
      otherNote: before?.otherNote ?? '',
      netPay: net,
    };
    await tx
      .insert(payrollItems)
      .values({ runId: run.id, staffId: person.id, ...values })
      .onConflictDoUpdate({ target: [payrollItems.runId, payrollItems.staffId], set: values });
  }
}

export async function recalculateMonth(tx: Tx, date: AdDate) {
  const [run] = await tx
    .select()
    .from(payrollRuns)
    .where(and(eq(payrollRuns.billingMonth, bsMonthOf(date)), eq(payrollRuns.status, 'draft')))
    .for('update');
  if (run) await recalculate(tx, run);
}

async function lockDraft(tx: Tx, runId: string) {
  const [run] = await tx.select().from(payrollRuns).where(eq(payrollRuns.id, runId)).for('update');
  const found = required(run);
  if (found.status === 'approved') throw new DomainError('This payroll is approved and locked.');
  return found;
}

export async function createRun(actor: Actor, month: BsMonth): Promise<string> {
  requirePermission(actor, 'payroll.manage');
  if (month > bsMonthOf(today())) throw new DomainError('That month has not started.', 'month');
  return db.transaction(async (tx) => {
    const [run] = await tx.insert(payrollRuns).values({ billingMonth: month }).returning();
    const created = required(run);
    await recalculate(tx, created);
    await audit(tx, actor, { action: 'payroll.drafted', entity: 'payroll', entityId: created.id, after: { month } });
    return created.id;
  });
}

export async function refreshRun(actor: Actor, runId: string) {
  requirePermission(actor, 'payroll.manage');
  await db.transaction(async (tx) => recalculate(tx, await lockDraft(tx, runId)));
}

export async function setItem(actor: Actor, input: z.output<typeof itemInput>) {
  requirePermission(actor, 'payroll.manage');
  await db.transaction(async (tx) => {
    const run = await lockDraft(tx, input.runId);
    const available = owed(await openAdvances(tx, input.staffId));
    if (input.advanceRecovery > available) {
      throw new DomainError(`Only ${formatMoney(available)} of advances is still owed.`, 'advanceRecovery');
    }
    const [item] = await tx
      .select()
      .from(payrollItems)
      .where(and(eq(payrollItems.runId, run.id), eq(payrollItems.staffId, input.staffId)));
    const { id, salary, absenceDeduction: absence } = required(item);
    const net = netPay({ salary, absence, advance: input.advanceRecovery, other: input.otherDeduction });
    if (net < 0) throw new DomainError('The deductions are more than the salary.', 'otherDeduction');
    if (input.otherDeduction > 0 && !input.otherNote) throw new DomainError('Say what the deduction is for.', 'otherNote');
    await tx
      .update(payrollItems)
      .set({
        advanceRecovery: input.advanceRecovery,
        otherDeduction: input.otherDeduction,
        otherNote: input.otherNote,
        netPay: net,
      })
      .where(eq(payrollItems.id, id));
    await audit(tx, actor, { action: 'payroll.item_changed', entity: 'payroll', entityId: run.id, before: item, after: input });
  });
}

const undecidedIn = (executor: Executor, month: BsMonth) =>
  executor
    .select({ staffId: staffAttendance.staffId, date: staffAttendance.date, dayPart: staffAttendance.dayPart, name: staff.name })
    .from(staffAttendance)
    .innerJoin(staff, eq(staff.id, staffAttendance.staffId))
    .where(
      and(
        eq(staffAttendance.payDecision, 'undecided'),
        gte(staffAttendance.date, monthStart(month)),
        lte(staffAttendance.date, monthEnd(month)),
      ),
    )
    .orderBy(asc(staff.code), asc(staffAttendance.date));

export async function approveRun(actor: Actor, runId: string) {
  requirePermission(actor, 'payroll.manage');
  await db.transaction(async (tx) => {
    const run = await lockDraft(tx, runId);
    if (today() <= monthEnd(run.billingMonth)) {
      throw new DomainError(`${formatMonth(run.billingMonth)} has not ended yet.`);
    }
    await recalculate(tx, run);
    const undecided = await undecidedIn(tx, run.billingMonth);
    if (undecided.length > 0) {
      throw new DomainError(`Decide ${undecided.length} absent or half days as paid or unpaid first.`);
    }
    const items = await tx.select().from(payrollItems).where(eq(payrollItems.runId, runId));
    for (const item of items.filter((row) => row.advanceRecovery > 0)) {
      const recovered = recoverAdvances(await openAdvances(tx, item.staffId), item.advanceRecovery);
      if (add(...recovered.map((part) => part.amount)) !== item.advanceRecovery) {
        throw new DomainError('An advance recovery is more than what is still owed.');
      }
      await tx
        .insert(advanceRecoveries)
        .values(recovered.map((part) => ({ payrollItemId: item.id, advanceId: part.id, amount: part.amount })));
    }
    await tx
      .update(payrollRuns)
      .set({ status: 'approved', approvedBy: actor.userId, approvedAt: new Date() })
      .where(eq(payrollRuns.id, runId));
    await audit(tx, actor, { action: 'payroll.approved', entity: 'payroll', entityId: runId, after: items });
  });
}

export async function markPaid(actor: Actor, runId: string, paidOn: AdDate) {
  requirePermission(actor, 'payroll.manage');
  if (paidOn > today()) throw new DomainError('The date cannot be in the future.', 'paidOn');
  await db.transaction(async (tx) => {
    const [run] = await tx
      .update(payrollRuns)
      .set({ paidOn })
      .where(and(eq(payrollRuns.id, runId), eq(payrollRuns.status, 'approved'), isNull(payrollRuns.paidOn)))
      .returning();
    if (!run) throw new DomainError('This payroll is not approved, or is already marked paid.');
    await audit(tx, actor, { action: 'payroll.paid', entity: 'payroll', entityId: runId, after: { paidOn } });
  });
}

export async function giveAdvance(actor: Actor, input: z.output<typeof advanceInput>) {
  requirePermission(actor, 'payroll.manage');
  if (input.paidOn > today()) throw new DomainError('The date cannot be in the future.', 'paidOn');
  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(salaryAdvances)
      .values({ ...input, recordedBy: actor.userId })
      .returning();
    await audit(tx, actor, { action: 'advance.given', entity: 'staff', entityId: input.staffId, after: required(row) });
  });
}

export function listRuns(actor: Actor) {
  requirePermission(actor, 'payroll.manage');
  return db
    .select({
      id: payrollRuns.id,
      month: payrollRuns.billingMonth,
      status: payrollRuns.status,
      paidOn: payrollRuns.paidOn,
      net: sql<number>`coalesce(sum(${payrollItems.netPay}), 0)::float8`,
    })
    .from(payrollRuns)
    .leftJoin(payrollItems, eq(payrollItems.runId, payrollRuns.id))
    .groupBy(payrollRuns.id)
    .orderBy(desc(payrollRuns.billingMonth));
}

export async function getRun(actor: Actor, runId: string) {
  requirePermission(actor, 'payroll.manage');
  const [run] = await db.select().from(payrollRuns).where(eq(payrollRuns.id, runId));
  const found = required(run);
  const items = await db
    .select({ item: payrollItems, code: staff.code, name: staff.name, position: staff.position })
    .from(payrollItems)
    .innerJoin(staff, eq(staff.id, payrollItems.staffId))
    .where(eq(payrollItems.runId, runId))
    .orderBy(asc(staff.code));
  const year = await yearOn(monthStart(found.billingMonth));
  const leave = year
    ? await db
        .select({
          staffId: staffAttendance.staffId,
          halfDays: sql<number>`sum(case ${staffAttendance.dayPart} when 'half' then 1 else 2 end)::int`,
        })
        .from(staffAttendance)
        .where(
          and(
            eq(staffAttendance.payDecision, 'paid'),
            inArray(staffAttendance.dayPart, ['half', 'absent']),
            gte(staffAttendance.date, year.startsOn),
            lte(staffAttendance.date, year.endsOn),
          ),
        )
        .groupBy(staffAttendance.staffId)
    : [];
  const { paidLeaveDays } = await getSettings();
  return {
    ...found,
    paidLeaveDays,
    undecided: await undecidedIn(db, found.billingMonth),
    items: await Promise.all(
      items.map(async ({ item, ...person }) => ({
        ...item,
        ...person,
        leaveUsed: (leave.find((row) => row.staffId === item.staffId)?.halfDays ?? 0) / 2,
        advanceOwed: found.status === 'draft' ? owed(await openAdvances(db, item.staffId)) : zero,
      })),
    ),
  };
}

export async function listAdvances(actor: Actor) {
  requirePermission(actor, 'payroll.manage');
  const rows = await db
    .select({
      id: salaryAdvances.id,
      name: staff.name,
      amount: salaryAdvances.amount,
      paidOn: salaryAdvances.paidOn,
      note: salaryAdvances.note,
      recovered: sql<number>`coalesce(sum(${advanceRecoveries.amount}), 0)::float8`,
    })
    .from(salaryAdvances)
    .innerJoin(staff, eq(staff.id, salaryAdvances.staffId))
    .leftJoin(advanceRecoveries, eq(advanceRecoveries.advanceId, salaryAdvances.id))
    .groupBy(salaryAdvances.id, staff.name)
    .orderBy(desc(salaryAdvances.paidOn));
  return rows.map((row) => ({ ...row, remaining: paisa(row.amount - row.recovered) }));
}
