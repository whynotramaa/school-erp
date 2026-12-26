import { and, asc, eq, inArray, isNull, notExists, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { lockFamilies } from '@/features/families/service';
import { families } from '@/features/families/tables';
import { students } from '@/features/students/tables';
import type { Actor } from '@/shared/access/actor';
import type { Executor, Tx } from '@/shared/db';
import { DomainError } from '@/shared/errors';
import { negate, paisa, type Paisa } from '@/shared/money';
import { allocateOldestFirst, type Allocation, type Due } from './rules';
import { invoiceLines, invoices, ledgerEntries, paymentAllocations, payments, reversals } from './tables';

export type LedgerPosting = Omit<typeof ledgerEntries.$inferInsert, 'id' | 'postedAt' | 'postedBy'>;

export async function postEntries(tx: Tx, actor: Actor, entries: readonly LedgerPosting[]) {
  const moving = entries.filter((entry) => entry.amount !== 0);
  if (moving.length === 0) return;
  await tx.insert(ledgerEntries).values(moving.map((entry) => ({ ...entry, postedBy: actor.userId })));
}

export async function lockFamily(tx: Tx, familyId: string) {
  const [family] = await lockFamilies(tx, [familyId]);
  if (!family || family.mergedInto) throw new DomainError('This family has moved. Reload the page.');
  return family;
}

export async function accountFamilies(executor: Executor, familyId: string): Promise<string[]> {
  const rows = await executor
    .select({ id: families.id })
    .from(families)
    .where(or(eq(families.id, familyId), eq(families.mergedInto, familyId)));
  return rows.map((row) => row.id);
}

export type OpenLine = Due & {
  description: string;
  feeHeadId: string;
  charged: Paisa;
  waived: Paisa;
  invoiceId: string;
};

const waiverLines = alias(invoiceLines, 'waiver_lines');

export async function linesOf(executor: Executor, studentIds: readonly string[]): Promise<OpenLine[]> {
  if (studentIds.length === 0) return [];
  const paid = executor
    .select({
      lineId: paymentAllocations.invoiceLineId,
      total: sql<string>`sum(${paymentAllocations.amount})`.as('total'),
    })
    .from(paymentAllocations)
    .groupBy(paymentAllocations.invoiceLineId)
    .as('paid');
  const rows = await executor
    .select({
      lineId: invoiceLines.id,
      invoiceId: invoices.id,
      studentId: invoices.studentId,
      month: invoices.billingMonth,
      code: students.code,
      description: invoiceLines.description,
      feeHeadId: invoiceLines.feeHeadId,
      charged: invoiceLines.amount,
      waived: waiverLines.amount,
      paid: paid.total,
    })
    .from(invoiceLines)
    .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
    .innerJoin(students, eq(students.id, invoices.studentId))
    .leftJoin(waiverLines, eq(waiverLines.waivesLineId, invoiceLines.id))
    .leftJoin(paid, eq(paid.lineId, invoiceLines.id))
    .where(
      and(
        inArray(invoices.studentId, [...studentIds]),
        isNull(invoiceLines.waivesLineId),
        notExists(
          executor
            .select({ id: reversals.id })
            .from(reversals)
            .where(eq(reversals.invoiceLineId, invoiceLines.id)),
        ),
      ),
    )
    .orderBy(asc(invoices.billingMonth), asc(students.code), asc(invoiceLines.description));
  return rows.map(({ code, paid: paidTotal, waived, ...row }) => ({
    ...row,
    order: `${code}/${row.description}/${row.lineId}`,
    waived: negate(waived ?? paisa(0)),
    due: paisa(row.charged + (waived ?? 0) - Number(paidTotal ?? 0)),
  }));
}

export type CreditSource = { paymentId: string; familyId: string; remaining: Paisa };

export async function creditSources(executor: Executor, familyIds: readonly string[]): Promise<CreditSource[]> {
  if (familyIds.length === 0) return [];
  const rows = await executor
    .select({
      paymentId: payments.id,
      familyId: payments.familyId,
      amount: payments.amount,
      used: sql<string>`coalesce(sum(${paymentAllocations.amount}), 0)`,
    })
    .from(payments)
    .leftJoin(paymentAllocations, eq(paymentAllocations.paymentId, payments.id))
    .where(
      and(
        inArray(payments.familyId, [...familyIds]),
        notExists(
          executor.select({ id: reversals.id }).from(reversals).where(eq(reversals.paymentId, payments.id)),
        ),
      ),
    )
    .groupBy(payments.id)
    .orderBy(asc(payments.postedAt), asc(payments.id));
  return rows
    .map((row) => ({ paymentId: row.paymentId, familyId: row.familyId, remaining: paisa(row.amount - Number(row.used)) }))
    .filter((source) => source.remaining > 0);
}

export async function recordAllocations(tx: Tx, paymentId: string, allocations: readonly Allocation[]) {
  if (allocations.length === 0) return;
  await tx
    .insert(paymentAllocations)
    .values(allocations.map((part) => ({ paymentId, invoiceLineId: part.lineId, amount: part.amount })));
}

export const membersOf = (executor: Executor, familyId: string) =>
  executor.select().from(students).where(eq(students.familyId, familyId)).orderBy(asc(students.code));

export async function applyCredit(tx: Tx, actor: Actor, familyId: string): Promise<void> {
  const sources = await creditSources(tx, await accountFamilies(tx, familyId));
  if (sources.length === 0) return;
  const members = await membersOf(tx, familyId);
  let dues: Due[] = await linesOf(
    tx,
    members.map((member) => member.id),
  );
  for (const source of sources) {
    const { allocations } = allocateOldestFirst(dues, source.remaining);
    if (allocations.length === 0) return;
    await recordAllocations(tx, source.paymentId, allocations);
    await postEntries(
      tx,
      actor,
      allocations.flatMap((part): LedgerPosting[] => [
        {
          studentId: part.studentId,
          amount: negate(part.amount),
          kind: 'credit_used',
          paymentId: source.paymentId,
          invoiceLineId: part.lineId,
          description: 'Paid from credit',
        },
        {
          familyId: source.familyId,
          amount: part.amount,
          kind: 'credit_used',
          paymentId: source.paymentId,
          invoiceLineId: part.lineId,
          description: 'Credit used',
        },
      ]),
    );
    const used = new Map(allocations.map((part) => [part.lineId, part.amount]));
    dues = dues.map((due) => ({ ...due, due: paisa(due.due - (used.get(due.lineId) ?? 0)) }));
  }
}

export async function creditOf(executor: Executor, familyId: string): Promise<Paisa> {
  const sources = await creditSources(executor, await accountFamilies(executor, familyId));
  return paisa(sources.reduce((total, source) => total + source.remaining, 0));
}
