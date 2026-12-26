import { randomUUID } from 'node:crypto';
import { and, eq, inArray, isNull, lte, ne, notExists, or, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { user } from '@/features/accounts/tables';
import { lockFamilies } from '@/features/families/service';
import { sectionLabel, yearOn } from '@/features/school/queries';
import { classes, sections, settings } from '@/features/school/tables';
import { enrollments, students } from '@/features/students/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { audit } from '@/shared/audit';
import {
  addDays,
  bsMonthOf,
  bsYearOf,
  dateOf,
  formatMonth,
  monthStart,
  today,
  type AdDate,
  type BsMonth,
} from '@/shared/calendar';
import { db, type Executor, type Tx } from '@/shared/db';
import { DomainError, required } from '@/shared/errors';
import { errorCode, logEvent } from '@/shared/log';
import { add, negate, paisa, type Paisa } from '@/shared/money';
import { nextReceiptNumber } from '@/shared/numbering';
import type { chargeInput, openingRowsInput, PaymentInput, rateInput } from './input';
import {
  applyCredit,
  creditOf,
  linesOf,
  lockFamily,
  membersOf,
  postEntries,
  recordAllocations,
  type LedgerPosting,
  type OpenLine,
} from './ledger';
import type { ReceiptContent } from './receipt';
import {
  allocateOldestFirst,
  allocateSplits,
  billableIn,
  chooseWaivedStudent,
  draftInvoice,
  paymentPostings,
  rateFor,
  type InvoiceDraft,
} from './rules';
import { feeHeads, feeRates, invoiceLines, invoices, ledgerEntries, oneOffCharges, paymentAllocations, payments, receipts, reversals } from './tables';

const clearApproval = (tx: Tx) => tx.update(settings).set({ feeTableApprovedAt: null, feeTableApprovedBy: null });

export async function addFeeHead(actor: Actor, name: string) {
  requirePermission(actor, 'fees.rates');
  await db.transaction(async (tx) => {
    const [head] = await tx.insert(feeHeads).values({ name, kind: 'other' }).returning();
    await audit(tx, actor, { action: 'fee.added', entity: 'fee', entityId: required(head).id, after: { name } });
  });
}

export async function setRate(actor: Actor, input: z.output<typeof rateInput>) {
  requirePermission(actor, 'fees.rates');
  await db.transaction(async (tx) => {
    const [before] = await tx
      .select()
      .from(feeRates)
      .where(
        and(
          eq(feeRates.feeHeadId, input.feeHeadId),
          input.classId ? eq(feeRates.classId, input.classId) : isNull(feeRates.classId),
          eq(feeRates.effectiveFrom, input.effectiveFrom),
        ),
      );
    await tx
      .insert(feeRates)
      .values(input)
      .onConflictDoUpdate({
        target: [feeRates.feeHeadId, feeRates.classId, feeRates.effectiveFrom],
        set: { amount: input.amount },
      });
    await clearApproval(tx);
    await audit(tx, actor, { action: 'rate.set', entity: 'fee', entityId: input.feeHeadId, before, after: input });
  });
}

export async function approveFeeTable(actor: Actor) {
  requirePermission(actor, 'fees.rates');
  await db.transaction(async (tx) => {
    await tx.update(settings).set({ feeTableApprovedAt: new Date(), feeTableApprovedBy: actor.userId });
    const rates = await tx.select().from(feeRates);
    await audit(tx, actor, { action: 'fee_table.approved', entity: 'settings', entityId: '1', after: rates });
  });
}

export async function addCharges(actor: Actor, input: z.output<typeof chargeInput>) {
  requirePermission(actor, 'fees.charge');
  return db.transaction(async (tx) => {
    const [head] = await tx.select().from(feeHeads).where(eq(feeHeads.id, input.feeHeadId));
    const { kind } = required(head);
    if (kind === 'tuition' || kind === 'transport') {
      throw new DomainError('Tuition and transport are added by the monthly invoice run.', 'feeHeadId');
    }
    let studentIds: string[] = [];
    if (input.target === 'student') {
      if (!input.studentId) throw new DomainError('Choose a student.', 'studentId');
      studentIds = [input.studentId];
    } else {
      if (!input.classId) throw new DomainError('Choose a class.', 'classId');
      const year = await yearOn(monthStart(input.month), tx);
      if (!year) throw new DomainError('That month is outside the school years in Settings.', 'month');
      const rows = await tx
        .select({ id: students.id })
        .from(enrollments)
        .innerJoin(students, eq(students.id, enrollments.studentId))
        .innerJoin(sections, eq(sections.id, enrollments.sectionId))
        .where(and(eq(sections.classId, input.classId), eq(enrollments.yearId, year.id), eq(students.status, 'active')));
      studentIds = rows.map((row) => row.id);
    }
    if (studentIds.length === 0) throw new DomainError('There are no active students in that class.', 'classId');
    const added = await tx
      .insert(oneOffCharges)
      .values(
        studentIds.map((studentId) => ({
          studentId,
          feeHeadId: input.feeHeadId,
          amount: input.amount,
          billingMonth: input.month,
          description: input.description,
          createdBy: actor.userId,
        })),
      )
      .onConflictDoNothing()
      .returning({ id: oneOffCharges.id });
    if (added.length === 0) throw new DomainError('That charge has already been added.');
    await audit(tx, actor, {
      action: 'charge.added',
      entity: input.target,
      entityId: input.studentId ?? input.classId ?? '',
      after: { ...input, students: added.length },
    });
    return { added: added.length };
  });
}

export type StudentDraft = {
  studentId: string;
  familyId: string;
  code: string;
  name: string;
  className: string;
  draft: InvoiceDraft | { kind: 'issued' };
};

export async function draftInvoices(
  executor: Executor,
  month: BsMonth,
  familyId: string | null,
): Promise<StudentDraft[]> {
  const year = await yearOn(monthStart(month), executor);
  if (!year) throw new DomainError('That month is outside the school years in Settings.', 'month');
  const people = await executor
    .select({
      student: students,
      enrollment: enrollments,
      classId: classes.id,
      className: classes.name,
      sectionName: sections.name,
      position: classes.position,
    })
    .from(enrollments)
    .innerJoin(students, eq(students.id, enrollments.studentId))
    .innerJoin(sections, eq(sections.id, enrollments.sectionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .where(
      and(
        eq(enrollments.yearId, year.id),
        familyId ? eq(students.familyId, familyId) : undefined,
        or(eq(students.status, 'active'), sql`${enrollments.endedOn} is not null`),
      ),
    )
    .orderBy(classes.position, sections.name, enrollments.rollNumber);
  const ids = people.map((person) => person.student.id);
  if (ids.length === 0) return [];
  const heads = await executor.select().from(feeHeads).where(inArray(feeHeads.kind, ['tuition', 'transport']));
  const rates = await executor.select().from(feeRates).where(lte(feeRates.effectiveFrom, month));
  const charges = await executor
    .select()
    .from(oneOffCharges)
    .where(
      and(
        inArray(oneOffCharges.studentId, ids),
        lte(oneOffCharges.billingMonth, month),
        notExists(
          executor
            .select({ id: invoiceLines.id })
            .from(invoiceLines)
            .where(eq(invoiceLines.oneOffChargeId, oneOffCharges.id)),
        ),
      ),
    )
    .orderBy(oneOffCharges.billingMonth, oneOffCharges.createdAt);
  const issued = await executor
    .select({ studentId: invoices.studentId })
    .from(invoices)
    .where(and(inArray(invoices.studentId, ids), eq(invoices.billingMonth, month)));
  const tuitionHeadId = required(heads.find((head) => head.kind === 'tuition')).id;
  const transportHeadId = required(heads.find((head) => head.kind === 'transport')).id;
  const issuedIds = new Set(issued.map((row) => row.studentId));
  const siblings = Map.groupBy(people, (person) => person.student.familyId);

  return people
    .filter((person) => billableIn(month, person.enrollment))
    .map(({ student, enrollment, classId, className, sectionName }) => {
      const waiver = chooseWaivedStudent(
        (siblings.get(student.familyId) ?? []).map((sibling) => ({
          studentId: sibling.student.id,
          code: sibling.student.code,
          birthDate: sibling.student.birthDate,
          admittedOn: sibling.student.admittedOn,
          startedOn: sibling.enrollment.startedOn,
          endedOn: sibling.enrollment.endedOn,
        })),
        month,
      );
      const draft = issuedIds.has(student.id)
        ? ({ kind: 'issued' } as const)
        : draftInvoice({
            studentId: student.id,
            tuitionHeadId,
            tuition: rateFor(rates, tuitionHeadId, classId, month),
            transportHeadId,
            transport: rateFor(rates, transportHeadId, classId, month),
            usesTransport: enrollment.usesTransport,
            charges: charges.filter((charge) => charge.studentId === student.id),
            waiver,
          });
      return {
        studentId: student.id,
        familyId: student.familyId,
        code: student.code,
        name: student.name,
        className: sectionLabel(className, sectionName),
        draft,
      };
    });
}

export async function studentBalance(executor: Executor, studentId: string): Promise<Paisa> {
  const [row] = await executor
    .select({ total: sql<string>`coalesce(sum(${ledgerEntries.amount}), 0)` })
    .from(ledgerEntries)
    .where(eq(ledgerEntries.studentId, studentId));
  return paisa(Number(row?.total ?? 0));
}

async function issueInvoice(tx: Tx, actor: Actor, month: BsMonth, student: StudentDraft): Promise<boolean> {
  if (student.draft.kind !== 'ready' || student.draft.lines.length === 0) return false;
  const [invoice] = await tx
    .insert(invoices)
    .values({
      studentId: student.studentId,
      familyId: student.familyId,
      billingMonth: month,
      className: student.className,
      previousBalance: await studentBalance(tx, student.studentId),
      issuedBy: actor.userId,
    })
    .onConflictDoNothing()
    .returning();
  if (!invoice) return false;
  const rows = student.draft.lines.map((line) => ({ ...line, id: randomUUID(), invoiceId: invoice.id }));
  await tx.insert(invoiceLines).values(
    rows.map(({ id, invoiceId, feeHeadId, description, amount, oneOffChargeId }) => ({
      id,
      invoiceId,
      feeHeadId,
      description,
      amount,
      oneOffChargeId,
    })),
  );
  const waived = rows.filter((row) => row.waived);
  if (waived.length > 0) {
    await tx.insert(invoiceLines).values(
      waived.map((row) => ({
        invoiceId: invoice.id,
        feeHeadId: row.feeHeadId,
        description: 'Sibling waiver',
        amount: negate(row.amount),
        waivesLineId: row.id,
      })),
    );
  }
  await postEntries(
    tx,
    actor,
    rows.flatMap((row): LedgerPosting[] => {
      const charge: LedgerPosting = {
        studentId: student.studentId,
        amount: row.amount,
        kind: 'charge',
        invoiceLineId: row.id,
        description: `${row.description}, ${formatMonth(month)}`,
      };
      const waiver: LedgerPosting = {
        ...charge,
        amount: negate(row.amount),
        kind: 'waiver',
        description: `Sibling waiver, ${formatMonth(month)}`,
      };
      return row.waived ? [charge, waiver] : [charge];
    }),
  );
  return true;
}

export async function issueFamilyInvoices(actor: Actor, month: BsMonth, familyId: string): Promise<number> {
  return db.transaction(async (tx) => {
    await lockFamily(tx, familyId);
    let issued = 0;
    for (const student of await draftInvoices(tx, month, familyId)) {
      if (await issueInvoice(tx, actor, month, student)) issued += 1;
    }
    if (issued > 0) await applyCredit(tx, actor, familyId);
    return issued;
  });
}

export async function runInvoices(actor: Actor, month: BsMonth) {
  requirePermission(actor, 'fees.invoice');
  const [school] = await db.select().from(settings);
  if (!required(school).feeTableApprovedAt) {
    throw new DomainError('The Principal must approve the fee table before invoices can be issued.');
  }
  if (month > bsMonthOf(today())) throw new DomainError('Invoices cannot be issued before the month starts.', 'month');
  const drafts = await draftInvoices(db, month, null);
  const familyIds = [
    ...new Set(drafts.filter((row) => row.draft.kind === 'ready').map((row) => row.familyId)),
  ];
  let issued = 0;
  let failed = 0;
  for (const familyId of familyIds) {
    try {
      issued += await issueFamilyInvoices(actor, month, familyId);
    } catch (error) {
      failed += 1;
      logEvent('invoice.family_failed', { id: familyId, code: errorCode(error) });
    }
  }
  await db.transaction((tx) =>
    audit(tx, actor, { action: 'invoices.issued', entity: 'month', entityId: String(month), after: { issued, failed } }),
  );
  return { issued, failed, held: drafts.filter((row) => row.draft.kind === 'held').length };
}

function receiptChildren(
  members: readonly (typeof students.$inferSelect)[],
  lines: readonly OpenLine[],
  classNames: ReadonlyMap<string, string>,
): ReceiptContent['children'] {
  const latest = lines.reduce((month, line) => Math.max(month, line.month), 0);
  return members
    .map((member) => {
      const shown = lines.filter(
        (line) => line.studentId === member.id && (line.due > 0 || (line.waived > 0 && line.month === latest)),
      );
      const waiver = add(...shown.map((line) => line.waived));
      const amounts = shown.map((line) => ({
        description: `${line.description}, ${formatMonth(line.month)}`,
        amount: add(line.due, line.waived),
      }));
      return {
        code: member.code,
        name: member.name,
        className: classNames.get(member.id) ?? '',
        lines: amounts,
        waiver,
        subtotal: paisa(add(...amounts.map((line) => line.amount)) - waiver),
      };
    })
    .filter((child) => child.lines.length > 0);
}

async function classNamesOf(executor: Executor, studentIds: readonly string[], date: AdDate) {
  const year = await yearOn(date, executor);
  if (!year || studentIds.length === 0) return new Map<string, string>();
  const rows = await executor
    .select({ studentId: enrollments.studentId, className: classes.name, sectionName: sections.name })
    .from(enrollments)
    .innerJoin(sections, eq(sections.id, enrollments.sectionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .where(and(eq(enrollments.yearId, year.id), inArray(enrollments.studentId, [...studentIds])));
  return new Map(rows.map((row) => [row.studentId, sectionLabel(row.className, row.sectionName)]));
}

async function lockFamilyOf(tx: Tx, studentIds: readonly string[]): Promise<string | null> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const familyOf = async () => {
      const rows = await tx
        .selectDistinct({ familyId: students.familyId })
        .from(students)
        .where(inArray(students.id, [...studentIds]));
      return rows.length === 1 ? (rows[0]?.familyId ?? null) : null;
    };
    const familyId = await familyOf();
    if (!familyId) return null;
    await lockFamily(tx, familyId);
    if ((await familyOf()) === familyId) return familyId;
  }
  return null;
}

const oldestReceiptDays = 31;

export function receivedDate(recordedAt: Date): AdDate {
  const claimed = dateOf(recordedAt);
  const now = today();
  return claimed > now || claimed < addDays(now, -oldestReceiptDays) ? now : claimed;
}

export type PaymentOutcome =
  | { kind: 'posted'; receiptId: string; receiptNumber: string }
  | { kind: 'needsReview'; reason: string };

export async function postPayment(
  tx: Tx,
  actor: Actor,
  input: PaymentInput,
  source: { recordedAt: Date; syncOperationId: string | null },
): Promise<PaymentOutcome> {
  requirePermission(actor, 'fees.collect');
  const familyId = await lockFamilyOf(tx, input.studentIds);
  if (!familyId) {
    return { kind: 'needsReview', reason: 'These children are no longer in one family. Choose where this payment belongs.' };
  }
  const members = await membersOf(tx, familyId);
  const memberIds = members.map((member) => member.id);
  const splits = input.splits;
  if (splits?.some((split) => !memberIds.includes(split.studentId))) {
    return { kind: 'needsReview', reason: 'The split names a child who is not in this family.' };
  }
  const lines = await linesOf(tx, memberIds);
  const allocated = splits ? allocateSplits(lines, splits) : allocateOldestFirst(lines, input.amount);
  const receivedOn = receivedDate(source.recordedAt);
  const [payment] = await tx
    .insert(payments)
    .values({
      familyId,
      amount: input.amount,
      mode: input.mode,
      reference: input.reference,
      receivedOn,
      syncOperationId: source.syncOperationId,
      postedBy: actor.userId,
    })
    .returning();
  const paymentId = required(payment).id;
  const number = await nextReceiptNumber(tx, bsYearOf(bsMonthOf(today())));
  await recordAllocations(tx, paymentId, allocated.allocations);
  await postEntries(
    tx,
    actor,
    paymentPostings(allocated).map(
      (posting): LedgerPosting =>
        posting.account === 'student'
          ? {
              studentId: posting.studentId,
              invoiceLineId: posting.lineId,
              amount: posting.amount,
              kind: 'payment',
              paymentId,
              description: `Payment, ${number}`,
            }
          : { familyId, amount: posting.amount, kind: 'credit', paymentId, description: `Credit, ${number}` },
    ),
  );
  await applyCredit(tx, actor, familyId);

  const classNames = await classNamesOf(tx, memberIds, today());
  const [receiver] = await tx.select({ name: user.name }).from(user).where(eq(user.id, actor.userId));
  const children = receiptChildren(members, lines, classNames);
  const after = await linesOf(tx, memberIds);
  const content: ReceiptContent = {
    receivedOn,
    familyName: members[0]?.fatherName ?? '',
    children,
    total: add(...children.map((child) => child.subtotal)),
    paid: input.amount,
    mode: input.mode,
    reference: input.reference,
    remaining: add(...after.map((line) => line.due)),
    credit: await creditOf(tx, familyId),
    receivedBy: receiver?.name ?? '',
  };
  const [receipt] = await tx.insert(receipts).values({ number, paymentId, content }).returning();
  const receiptId = required(receipt).id;
  await audit(tx, actor, {
    action: 'payment.posted',
    entity: 'family',
    entityId: familyId,
    after: { paymentId, number, amount: input.amount, mode: input.mode, reference: input.reference },
  });
  return { kind: 'posted', receiptId, receiptNumber: number };
}

export async function reversePayment(actor: Actor, paymentId: string, reason: string) {
  requirePermission(actor, 'fees.reverse');
  await db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments).where(eq(payments.id, paymentId));
    const { familyId, amount } = required(payment);
    await lockCurrentFamily(tx, familyId);
    const [reversal] = await tx
      .insert(reversals)
      .values({ paymentId, reason, reversedOn: today(), postedBy: actor.userId })
      .onConflictDoNothing()
      .returning();
    if (!reversal) throw new DomainError('This payment has already been reversed.');
    const allocations = await netAllocations(tx, eq(paymentAllocations.paymentId, paymentId));
    await recordAllocations(
      tx,
      paymentId,
      allocations.map((part) => ({ ...part, amount: negate(part.amount) })),
    );
    const allocated = add(...allocations.map((part) => part.amount));
    await postEntries(tx, actor, [
      ...allocations.map(
        (part): LedgerPosting => ({
          studentId: part.studentId,
          invoiceLineId: part.lineId,
          amount: part.amount,
          kind: 'reversal',
          paymentId,
          reversalId: reversal.id,
          description: `Payment reversed: ${reason}`,
        }),
      ),
      {
        familyId,
        amount: paisa(amount - allocated),
        kind: 'reversal',
        paymentId,
        reversalId: reversal.id,
        description: `Payment reversed: ${reason}`,
      },
    ]);
    await audit(tx, actor, { action: 'payment.reversed', entity: 'payment', entityId: paymentId, before: payment, reason });
  });
}

export async function reverseCharge(actor: Actor, lineId: string, reason: string) {
  requirePermission(actor, 'fees.reverse');
  await db.transaction(async (tx) => {
    const [line] = await tx
      .select({ studentId: invoices.studentId, waivesLineId: invoiceLines.waivesLineId, familyId: students.familyId })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .innerJoin(students, eq(students.id, invoices.studentId))
      .where(eq(invoiceLines.id, lineId));
    const { studentId, waivesLineId, familyId } = required(line);
    if (waivesLineId) throw new DomainError('Reverse the charge itself, not its waiver.');
    await lockFamily(tx, familyId);
    const open = (await linesOf(tx, [studentId])).find((candidate) => candidate.lineId === lineId);
    if (!open) throw new DomainError('This charge has already been reversed.');
    const [reversal] = await tx
      .insert(reversals)
      .values({ invoiceLineId: lineId, reason, reversedOn: today(), postedBy: actor.userId })
      .onConflictDoNothing()
      .returning();
    if (!reversal) throw new DomainError('This charge has already been reversed.');
    const allocations = await netAllocations(tx, eq(paymentAllocations.invoiceLineId, lineId));
    if (allocations.length > 0) {
      await tx.insert(paymentAllocations).values(
        allocations.map((part) => ({ paymentId: part.paymentId, invoiceLineId: lineId, amount: negate(part.amount) })),
      );
    }
    const shared = { kind: 'reversal' as const, invoiceLineId: lineId, reversalId: reversal.id, description: `Charge reversed: ${reason}` };
    await postEntries(tx, actor, [
      { ...shared, studentId, amount: negate(paisa(open.charged - open.waived)) },
      ...allocations.flatMap((part): LedgerPosting[] => [
        { ...shared, studentId, paymentId: part.paymentId, amount: part.amount },
        { ...shared, familyId: part.familyId, paymentId: part.paymentId, amount: negate(part.amount) },
      ]),
    ]);
    await applyCredit(tx, actor, familyId);
    await audit(tx, actor, { action: 'charge.reversed', entity: 'invoice_line', entityId: lineId, before: open, reason });
  });
}

async function lockCurrentFamily(tx: Tx, familyId: string) {
  const [family] = await lockFamilies(tx, [familyId]);
  if (family?.mergedInto) await lockFamily(tx, family.mergedInto);
}

async function netAllocations(tx: Tx, condition: ReturnType<typeof eq>) {
  const total = sql<string>`sum(${paymentAllocations.amount})`;
  const rows = await tx
    .select({
      paymentId: paymentAllocations.paymentId,
      familyId: payments.familyId,
      lineId: paymentAllocations.invoiceLineId,
      studentId: invoices.studentId,
      total,
    })
    .from(paymentAllocations)
    .innerJoin(payments, eq(payments.id, paymentAllocations.paymentId))
    .innerJoin(invoiceLines, eq(invoiceLines.id, paymentAllocations.invoiceLineId))
    .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
    .where(condition)
    .groupBy(paymentAllocations.paymentId, payments.familyId, paymentAllocations.invoiceLineId, invoices.studentId)
    .having(ne(total, sql`0`));
  return rows.map(({ total: amount, ...row }) => ({ ...row, amount: paisa(Number(amount)) }));
}

export async function markPrinted(actor: Actor, receiptId: string): Promise<{ copy: boolean }> {
  requirePermission(actor, 'fees.collect');
  return db.transaction(async (tx) => {
    const first = await tx
      .update(receipts)
      .set({ firstPrintedAt: new Date() })
      .where(and(eq(receipts.id, receiptId), isNull(receipts.firstPrintedAt)))
      .returning({ id: receipts.id });
    await audit(tx, actor, { action: 'receipt.printed', entity: 'receipt', entityId: receiptId });
    return { copy: first.length === 0 };
  });
}

export async function importOpeningBalances(actor: Actor, input: z.output<typeof openingRowsInput>) {
  requirePermission(actor, 'fees.rates');
  return db.transaction(async (tx) => {
    const [head] = await tx.select().from(feeHeads).where(eq(feeHeads.kind, 'previous'));
    const feeHeadId = required(head).id;
    let dues = paisa(0);
    let advances = paisa(0);
    for (const row of input.rows) {
      const [student] = await tx.select().from(students).where(eq(students.code, row.code));
      if (!student) throw new DomainError(`There is no student with ID ${row.code}.`);
      await lockFamily(tx, student.familyId);
      const [earlier] = await tx
        .select({ id: oneOffCharges.id })
        .from(oneOffCharges)
        .where(and(eq(oneOffCharges.studentId, student.id), eq(oneOffCharges.feeHeadId, feeHeadId)));
      const [earlierAdvance] = await tx
        .select({ id: payments.id })
        .from(payments)
        .where(and(eq(payments.mode, 'opening'), eq(payments.reference, row.code)));
      if (earlier || earlierAdvance) throw new DomainError(`${row.code} already has an opening balance.`);
      if (row.dues > 0) {
        await tx.insert(oneOffCharges).values({
          studentId: student.id,
          feeHeadId,
          amount: row.dues,
          billingMonth: bsMonthOf(today()),
          description: 'Dues from before this system',
          createdBy: actor.userId,
        });
        dues = add(dues, row.dues);
      }
      if (row.advance > 0) {
        const [payment] = await tx
          .insert(payments)
          .values({
            familyId: student.familyId,
            amount: row.advance,
            mode: 'opening',
            reference: row.code,
            receivedOn: today(),
            postedBy: actor.userId,
          })
          .returning();
        await postEntries(tx, actor, [
          {
            familyId: student.familyId,
            amount: negate(row.advance),
            kind: 'credit',
            paymentId: required(payment).id,
            description: 'Advance from before this system',
          },
        ]);
        await applyCredit(tx, actor, student.familyId);
        advances = add(advances, row.advance);
      }
    }
    await audit(tx, actor, {
      action: 'opening_balances.imported',
      entity: 'settings',
      entityId: '1',
      after: { rows: input.rows.length, dues, advances },
    });
    return { rows: input.rows.length, dues, advances };
  });
}
