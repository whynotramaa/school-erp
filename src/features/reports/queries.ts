import { and, between, count, eq, isNull, ne, sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { expenseCategories, expenses } from '@/features/expenses/tables';
import { feeHeads, invoiceLines, invoices, ledgerEntries, payments, reversals } from '@/features/fees/tables';
import { payrollItems, payrollRuns, salaryAdvances } from '@/features/payroll/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { datesBetween, monthEnd, monthStart, type AdDate, type BsMonth } from '@/shared/calendar';
import { db } from '@/shared/db';
import { add, paisa, type Paisa } from '@/shared/money';

const total = (column: AnyPgColumn): SQL<string> => sql<string>`coalesce(sum(${column}), 0)`;
const amountOf = (rows: readonly { total: string }[]): Paisa => paisa(Number(rows[0]?.total ?? 0));

async function collected(from: AdDate, to: AdDate): Promise<Paisa> {
  const [received, reversed] = await Promise.all([
    db
      .select({ total: total(payments.amount) })
      .from(payments)
      .where(and(between(payments.receivedOn, from, to), ne(payments.mode, 'opening'))),
    db
      .select({ total: total(payments.amount) })
      .from(reversals)
      .innerJoin(payments, eq(payments.id, reversals.paymentId))
      .where(and(between(reversals.reversedOn, from, to), ne(payments.mode, 'opening'))),
  ]);
  return paisa(amountOf(received) - amountOf(reversed));
}

const spent = async (from: AdDate, to: AdDate) =>
  amountOf(
    await db
      .select({ total: total(expenses.amount) })
      .from(expenses)
      .where(and(between(expenses.date, from, to), isNull(expenses.voidedAt))),
  );

export async function collectionsAndExpenses(actor: Actor, from: AdDate, to: AdDate) {
  requirePermission(actor, 'reports.daily');
  const [collections, expenseTotal] = await Promise.all([collected(from, to), spent(from, to)]);
  return { collections, expenses: expenseTotal };
}

export async function moneyByDay(actor: Actor, from: AdDate, to: AdDate) {
  requirePermission(actor, 'reports.daily');
  const [received, reversed, spentRows] = await Promise.all([
    db
      .select({ date: payments.receivedOn, total: total(payments.amount) })
      .from(payments)
      .where(and(between(payments.receivedOn, from, to), ne(payments.mode, 'opening')))
      .groupBy(payments.receivedOn),
    db
      .select({ date: reversals.reversedOn, total: total(payments.amount) })
      .from(reversals)
      .innerJoin(payments, eq(payments.id, reversals.paymentId))
      .where(and(between(reversals.reversedOn, from, to), ne(payments.mode, 'opening')))
      .groupBy(reversals.reversedOn),
    db
      .select({ date: expenses.date, total: total(expenses.amount) })
      .from(expenses)
      .where(and(between(expenses.date, from, to), isNull(expenses.voidedAt)))
      .groupBy(expenses.date),
  ]);
  const on = (rows: readonly { date: AdDate; total: string }[], date: AdDate) => amountOf(rows.filter((row) => row.date === date));
  return datesBetween(from, to).map((date) => ({
    date,
    collections: paisa(on(received, date) - on(reversed, date)),
    expenses: on(spentRows, date),
  }));
}

export async function pendingDues(actor: Actor): Promise<Paisa> {
  requirePermission(actor, 'reports.daily');
  const rows = await db
    .select({ total: total(ledgerEntries.amount) })
    .from(ledgerEntries)
    .where(sql`${ledgerEntries.studentId} is not null`);
  return amountOf(rows);
}

export async function collectionsByMode(actor: Actor, from: AdDate, to: AdDate) {
  requirePermission(actor, 'reports.daily');
  const [received, reversed] = await Promise.all([
    db
      .select({ mode: payments.mode, total: total(payments.amount) })
      .from(payments)
      .where(and(between(payments.receivedOn, from, to), ne(payments.mode, 'opening')))
      .groupBy(payments.mode),
    db
      .select({ mode: payments.mode, total: total(payments.amount) })
      .from(reversals)
      .innerJoin(payments, eq(payments.id, reversals.paymentId))
      .where(and(between(reversals.reversedOn, from, to), ne(payments.mode, 'opening')))
      .groupBy(payments.mode),
  ]);
  return (mode: string): Paisa =>
    paisa(amountOf(received.filter((row) => row.mode === mode)) - amountOf(reversed.filter((row) => row.mode === mode)));
}

export async function cashFlow(actor: Actor, from: AdDate, to: AdDate) {
  requirePermission(actor, 'reports.full');
  const [collections, expenseTotal, advances, salaries] = await Promise.all([
    collected(from, to),
    spent(from, to),
    db
      .select({ total: total(salaryAdvances.amount) })
      .from(salaryAdvances)
      .where(between(salaryAdvances.paidOn, from, to))
      .then(amountOf),
    db
      .select({ total: total(payrollItems.netPay) })
      .from(payrollItems)
      .innerJoin(payrollRuns, eq(payrollRuns.id, payrollItems.runId))
      .where(between(payrollRuns.paidOn, from, to))
      .then(amountOf),
  ]);
  const out = add(expenseTotal, advances, salaries);
  return { collections, expenses: expenseTotal, advances, salaries, net: paisa(collections - out) };
}

export async function profitAndLoss(actor: Actor, month: BsMonth) {
  requirePermission(actor, 'reports.full');
  const [billed, byCategory, salaryRows] = await Promise.all([
    db
      .select({
        head: feeHeads.name,
        charged: sql<number>`(sum(${invoiceLines.amount}) filter (where ${invoiceLines.waivesLineId} is null))::float8`,
        waived: sql<number>`coalesce(-sum(${invoiceLines.amount}) filter (where ${invoiceLines.waivesLineId} is not null), 0)::float8`,
      })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .innerJoin(feeHeads, eq(feeHeads.id, invoiceLines.feeHeadId))
      .leftJoin(reversals, sql`${reversals.invoiceLineId} = coalesce(${invoiceLines.waivesLineId}, ${invoiceLines.id})`)
      .where(and(eq(invoices.billingMonth, month), isNull(reversals.id), ne(feeHeads.kind, 'previous')))
      .groupBy(feeHeads.name)
      .orderBy(feeHeads.name),
    db
      .select({ category: expenseCategories.name, amount: sql<number>`sum(${expenses.amount})::float8` })
      .from(expenses)
      .innerJoin(expenseCategories, eq(expenseCategories.id, expenses.categoryId))
      .where(and(between(expenses.date, monthStart(month), monthEnd(month)), isNull(expenses.voidedAt)))
      .groupBy(expenseCategories.name)
      .orderBy(expenseCategories.name),
    db
      .select({
        total: sql<string>`coalesce(sum(${payrollItems.salary} - ${payrollItems.absenceDeduction} - ${payrollItems.otherDeduction}), 0)`,
        items: count(),
      })
      .from(payrollItems)
      .innerJoin(payrollRuns, eq(payrollRuns.id, payrollItems.runId))
      .where(and(eq(payrollRuns.billingMonth, month), eq(payrollRuns.status, 'approved'))),
  ]);
  const income = add(...billed.map((row) => row.charged - row.waived));
  const expenseTotal = add(...byCategory.map((row) => row.amount));
  const salaries = amountOf(salaryRows);
  return { billed, byCategory, salaries, salariesApproved: (salaryRows[0]?.items ?? 0) > 0, profit: paisa(income - expenseTotal - salaries) };
}
