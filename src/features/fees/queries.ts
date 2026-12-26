import { and, asc, desc, eq, gte, ilike, inArray, isNull, lte, ne, or, sql, type SQL } from 'drizzle-orm';
import { user } from '@/features/accounts/tables';
import { families, familySuggestions } from '@/features/families/tables';
import { currentYear, sectionLabel } from '@/features/school/queries';
import { classes, sections } from '@/features/school/tables';
import { enrollments, students } from '@/features/students/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { type AdDate, type BsMonth } from '@/shared/calendar';
import { db } from '@/shared/db';
import { notFound, required } from '@/shared/errors';
import { add, paisa } from '@/shared/money';
import type { OfflineFamilies } from '@/shared/offline/types';
import { accountFamilies, creditOf, linesOf } from './ledger';
import { draftInvoices } from './service';
import {
  feeHeads,
  feeRates,
  invoiceLines,
  invoices,
  ledgerEntries,
  oneOffCharges,
  payments,
  receipts,
  reversals,
} from './tables';

const pageSize = 50;

export async function feeTable(actor: Actor) {
  requirePermission(actor, 'fees.charge');
  const [heads, rates] = await Promise.all([
    db.select().from(feeHeads).orderBy(asc(feeHeads.name)),
    db
      .select({
        id: feeRates.id,
        feeHeadId: feeRates.feeHeadId,
        headName: feeHeads.name,
        classId: feeRates.classId,
        className: classes.name,
        amount: feeRates.amount,
        effectiveFrom: feeRates.effectiveFrom,
      })
      .from(feeRates)
      .innerJoin(feeHeads, eq(feeHeads.id, feeRates.feeHeadId))
      .leftJoin(classes, eq(classes.id, feeRates.classId))
      .orderBy(asc(feeHeads.name), asc(classes.position), desc(feeRates.effectiveFrom)),
  ]);
  return { heads, rates };
}

const balances = () =>
  db
    .select({
      studentId: ledgerEntries.studentId,
      total: sql<string>`sum(${ledgerEntries.amount})`.as('balance_total'),
    })
    .from(ledgerEntries)
    .groupBy(ledgerEntries.studentId)
    .as('balances');

export async function offlineFamilies(actor: Actor): Promise<OfflineFamilies> {
  requirePermission(actor, 'fees.collect');
  const year = await currentYear();
  const balance = balances();
  const rows = await db
    .select({
      id: students.id,
      code: students.code,
      name: students.name,
      phone: students.phone,
      status: students.status,
      familyId: families.id,
      familyName: families.name,
      className: classes.name,
      sectionName: sections.name,
      due: balance.total,
    })
    .from(students)
    .innerJoin(families, eq(families.id, students.familyId))
    .leftJoin(
      enrollments,
      and(eq(enrollments.studentId, students.id), year ? eq(enrollments.yearId, year.id) : sql`false`),
    )
    .leftJoin(sections, eq(sections.id, enrollments.sectionId))
    .leftJoin(classes, eq(classes.id, sections.classId))
    .leftJoin(balance, eq(balance.studentId, students.id))
    .orderBy(asc(students.code));
  const credits = await db
    .select({
      familyId: sql<string>`coalesce(${families.mergedInto}, ${families.id})`,
      total: sql<string>`-sum(${ledgerEntries.amount})`,
    })
    .from(ledgerEntries)
    .innerJoin(families, eq(families.id, ledgerEntries.familyId))
    .groupBy(sql`coalesce(${families.mergedInto}, ${families.id})`);
  const creditByFamily = new Map(credits.map((credit) => [credit.familyId, Number(credit.total)]));
  const visible = rows.filter((row) => row.status === 'active' || Number(row.due ?? 0) !== 0);
  return {
    userId: actor.userId,
    loadedAt: new Date().toISOString(),
    families: [...Map.groupBy(visible, (row) => row.familyId)].map(([id, children]) => ({
      id,
      name: children[0]?.familyName ?? '',
      phone: children.find((child) => child.phone)?.phone ?? '',
      credit: creditByFamily.get(id) ?? 0,
      children: children.map((child) => ({
        id: child.id,
        code: child.code,
        name: child.name,
        className: child.className && child.sectionName ? sectionLabel(child.className, child.sectionName) : '',
        due: Number(child.due ?? 0),
      })),
    })),
  };
}

async function familyAccount(familyId: string) {
  const members = await db.select().from(students).where(eq(students.familyId, familyId)).orderBy(asc(students.code));
  const ids = members.map((member) => member.id);
  const familyIds = await accountFamilies(db, familyId);
  const [lines, credit, paid] = await Promise.all([
    linesOf(db, ids),
    creditOf(db, familyId),
    db
      .select({
        id: payments.id,
        amount: payments.amount,
        mode: payments.mode,
        reference: payments.reference,
        receivedOn: payments.receivedOn,
        receiptId: receipts.id,
        number: receipts.number,
        reversedOn: reversals.reversedOn,
        reversalReason: reversals.reason,
      })
      .from(payments)
      .leftJoin(receipts, eq(receipts.paymentId, payments.id))
      .leftJoin(reversals, eq(reversals.paymentId, payments.id))
      .where(inArray(payments.familyId, familyIds.length > 0 ? familyIds : [familyId]))
      .orderBy(desc(payments.postedAt)),
  ]);
  return {
    credit,
    payments: paid,
    children: members.map((member) => {
      const own = lines.filter((line) => line.studentId === member.id);
      return {
        id: member.id,
        code: member.code,
        name: member.name,
        status: member.status,
        due: add(...own.map((line) => line.due)),
        lines: own,
      };
    }),
  };
}

export async function getFamilyAccount(actor: Actor, familyId: string) {
  requirePermission(actor, 'fees.collect');
  const [family] = await db.select().from(families).where(eq(families.id, familyId));
  const { name, mergedInto } = required(family);
  const pending = await db
    .select({ id: familySuggestions.id })
    .from(familySuggestions)
    .innerJoin(students, eq(students.id, familySuggestions.studentId))
    .where(
      and(
        eq(familySuggestions.status, 'pending'),
        or(eq(students.familyId, familyId), eq(familySuggestions.targetFamilyId, familyId)),
      ),
    );
  return { id: familyId, name, mergedInto, hasPendingMatch: pending.length > 0, ...(await familyAccount(familyId)) };
}

export async function getOwnFamilies(actor: Actor) {
  if (actor.role !== 'parent') throw notFound();
  return Promise.all(actor.familyIds.map(async (id) => ({ id, ...(await familyAccount(id)) })));
}

export async function getStatement(actor: Actor, studentId: string) {
  requirePermission(actor, 'fees.collect');
  const [student] = await db.select({ name: students.name, code: students.code, familyId: students.familyId }).from(students).where(eq(students.id, studentId));
  const entries = await db
    .select()
    .from(ledgerEntries)
    .where(eq(ledgerEntries.studentId, studentId))
    .orderBy(desc(ledgerEntries.postedAt), desc(ledgerEntries.amount));
  return { student: required(student), entries };
}

export async function invoicePreview(actor: Actor, month: BsMonth) {
  requirePermission(actor, 'fees.invoice');
  return draftInvoices(db, month, null);
}

export async function listInvoices(actor: Actor, month: BsMonth) {
  requirePermission(actor, 'fees.invoice');
  return db
    .select({
      id: invoices.id,
      code: students.code,
      name: students.name,
      className: invoices.className,
      previousBalance: invoices.previousBalance,
      total: sql<number>`sum(${invoiceLines.amount})::float8`,
    })
    .from(invoices)
    .innerJoin(students, eq(students.id, invoices.studentId))
    .innerJoin(invoiceLines, eq(invoiceLines.invoiceId, invoices.id))
    .where(eq(invoices.billingMonth, month))
    .groupBy(invoices.id, students.id)
    .orderBy(asc(invoices.className), asc(students.code));
}

export async function getInvoice(actor: Actor, invoiceId: string) {
  if (actor.role !== 'parent') requirePermission(actor, 'fees.invoice');
  const [row] = await db
    .select({ invoice: invoices, student: students })
    .from(invoices)
    .innerJoin(students, eq(students.id, invoices.studentId))
    .where(eq(invoices.id, invoiceId));
  const { invoice, student } = required(row);
  if (actor.role === 'parent' && !actor.familyIds.includes(student.familyId)) throw notFound();
  const lines = await db
    .select({
      id: invoiceLines.id,
      description: invoiceLines.description,
      amount: invoiceLines.amount,
      waivesLineId: invoiceLines.waivesLineId,
      reversedOn: reversals.reversedOn,
      reversalReason: reversals.reason,
    })
    .from(invoiceLines)
    .leftJoin(reversals, eq(reversals.invoiceLineId, invoiceLines.id))
    .where(eq(invoiceLines.invoiceId, invoiceId))
    .orderBy(desc(invoiceLines.amount));
  return { ...invoice, student, lines };
}

export async function getReceipt(actor: Actor, receiptId: string) {
  if (actor.role !== 'parent') requirePermission(actor, 'fees.collect');
  const [row] = await db
    .select({ receipt: receipts, payment: payments, reversedOn: reversals.reversedOn, reason: reversals.reason })
    .from(receipts)
    .innerJoin(payments, eq(payments.id, receipts.paymentId))
    .leftJoin(reversals, eq(reversals.paymentId, payments.id))
    .where(eq(receipts.id, receiptId));
  const { receipt, payment, reversedOn, reason } = required(row);
  if (actor.role === 'parent') {
    const own = await Promise.all(actor.familyIds.map((id) => accountFamilies(db, id)));
    if (!own.flat().includes(payment.familyId)) throw notFound();
  }
  return { ...receipt, familyId: payment.familyId, reversedOn, reversalReason: reason };
}

export async function listReceipts(actor: Actor, filter: { search: string; from: AdDate; to: AdDate; page: number }) {
  requirePermission(actor, 'fees.collect');
  const conditions: (SQL | undefined)[] = [gte(payments.receivedOn, filter.from), lte(payments.receivedOn, filter.to)];
  if (filter.search) {
    conditions.push(
      or(
        ilike(receipts.number, `%${filter.search}%`),
        ilike(payments.reference, `%${filter.search}%`),
        sql`${receipts.content}->>'familyName' ilike ${`%${filter.search}%`}`,
      ),
    );
  }
  const rows = await db
    .select({
      id: receipts.id,
      number: receipts.number,
      content: receipts.content,
      amount: payments.amount,
      mode: payments.mode,
      receivedOn: payments.receivedOn,
      reversedOn: reversals.reversedOn,
      reference: payments.reference,
      receivedBy: user.name,
    })
    .from(receipts)
    .innerJoin(payments, eq(payments.id, receipts.paymentId))
    .leftJoin(reversals, eq(reversals.paymentId, payments.id))
    .leftJoin(user, eq(user.id, payments.postedBy))
    .where(and(...conditions))
    .orderBy(desc(receipts.createdAt))
    .limit(pageSize + 1)
    .offset((filter.page - 1) * pageSize);
  return { rows: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}

export async function listDues(actor: Actor) {
  const offline = await offlineFamilies(actor);
  return offline.families
    .map((family) => ({ ...family, due: paisa(family.children.reduce((total, child) => total + child.due, 0)) }))
    .filter((family) => family.due > 0)
    .toSorted((first, second) => second.due - first.due);
}

export function waitingCharges(actor: Actor) {
  requirePermission(actor, 'fees.charge');
  return db
    .select({
      id: oneOffCharges.id,
      code: students.code,
      name: students.name,
      description: oneOffCharges.description,
      amount: oneOffCharges.amount,
      billingMonth: oneOffCharges.billingMonth,
    })
    .from(oneOffCharges)
    .innerJoin(students, eq(students.id, oneOffCharges.studentId))
    .leftJoin(invoiceLines, eq(invoiceLines.oneOffChargeId, oneOffCharges.id))
    .where(and(isNull(invoiceLines.id), ne(students.status, 'graduated')))
    .orderBy(desc(oneOffCharges.createdAt))
    .limit(200);
}
