import { monthEnd, monthStart, type AdDate, type BsMonth } from '@/shared/calendar';
import { add, negate, paisa, smaller, type Paisa } from '@/shared/money';

export type Sibling = {
  studentId: string;
  code: string;
  birthDate: AdDate | null;
  admittedOn: AdDate;
  startedOn: AdDate;
  endedOn: AdDate | null;
};

export type WaiverDecision = { kind: 'none' } | { kind: 'held' } | { kind: 'waived'; studentId: string };

const activeOn = (date: AdDate, enrollment: Pick<Sibling, 'startedOn' | 'endedOn'>): boolean =>
  enrollment.startedOn <= date && (enrollment.endedOn === null || enrollment.endedOn >= date);

export const billableIn = (month: BsMonth, enrollment: Pick<Sibling, 'startedOn' | 'endedOn'>): boolean =>
  enrollment.startedOn <= monthEnd(month) &&
  (enrollment.endedOn === null || enrollment.endedOn >= monthStart(month));

const byYoungest = (first: Sibling, second: Sibling): number =>
  (second.birthDate ?? '').localeCompare(first.birthDate ?? '') ||
  second.admittedOn.localeCompare(first.admittedOn) ||
  second.code.localeCompare(first.code, 'en', { numeric: true });

export function chooseWaivedStudent(siblings: readonly Sibling[], month: BsMonth): WaiverDecision {
  const active = siblings.filter((sibling) => activeOn(monthStart(month), sibling));
  if (active.length < 3) return { kind: 'none' };
  if (active.some((sibling) => sibling.birthDate === null)) return { kind: 'held' };
  const [youngest] = active.toSorted(byYoungest);
  return youngest ? { kind: 'waived', studentId: youngest.studentId } : { kind: 'none' };
}

export type Rate = { feeHeadId: string; classId: string | null; amount: Paisa; effectiveFrom: BsMonth };

export function rateFor(
  rates: readonly Rate[],
  feeHeadId: string,
  classId: string,
  month: BsMonth,
): Paisa | null {
  const usable = rates.filter((rate) => rate.feeHeadId === feeHeadId && rate.effectiveFrom <= month);
  const latest = (scope: string | null) =>
    usable
      .filter((rate) => rate.classId === scope)
      .toSorted((first, second) => second.effectiveFrom - first.effectiveFrom)[0];
  return (latest(classId) ?? latest(null))?.amount ?? null;
}

export type DraftLine = {
  feeHeadId: string;
  description: string;
  amount: Paisa;
  oneOffChargeId: string | null;
  waived: boolean;
};

export type InvoiceDraft = { kind: 'ready'; lines: DraftLine[]; total: Paisa } | { kind: 'held'; reason: string };

export type InvoiceFacts = {
  tuitionHeadId: string;
  tuition: Paisa | null;
  transportHeadId: string;
  transport: Paisa | null;
  usesTransport: boolean;
  charges: readonly { id: string; feeHeadId: string; description: string; amount: Paisa }[];
  waiver: WaiverDecision;
  studentId: string;
};

export function draftInvoice(facts: InvoiceFacts): InvoiceDraft {
  if (facts.waiver.kind === 'held') return { kind: 'held', reason: 'A child in this family has no birth date.' };
  if (facts.tuition === null) return { kind: 'held', reason: 'This class has no tuition rate.' };
  if (facts.usesTransport && facts.transport === null) return { kind: 'held', reason: 'There is no transport rate.' };
  const waived = facts.waiver.kind === 'waived' && facts.waiver.studentId === facts.studentId;
  const lines: DraftLine[] = [];
  if (facts.tuition > 0) {
    lines.push({
      feeHeadId: facts.tuitionHeadId,
      description: 'Tuition',
      amount: facts.tuition,
      oneOffChargeId: null,
      waived,
    });
  }
  if (facts.usesTransport && facts.transport) {
    lines.push({
      feeHeadId: facts.transportHeadId,
      description: 'Transport',
      amount: facts.transport,
      oneOffChargeId: null,
      waived: false,
    });
  }
  for (const charge of facts.charges) {
    lines.push({
      feeHeadId: charge.feeHeadId,
      description: charge.description,
      amount: charge.amount,
      oneOffChargeId: charge.id,
      waived: false,
    });
  }
  return { kind: 'ready', lines, total: add(...lines.map((line) => (line.waived ? 0 : line.amount))) };
}

export type Due = { lineId: string; studentId: string; month: BsMonth; order: string; due: Paisa };
export type Allocation = { lineId: string; studentId: string; amount: Paisa };
export type Allocated = { allocations: Allocation[]; excess: Paisa };

const oldestFirst = (first: Due, second: Due): number =>
  first.month - second.month || first.order.localeCompare(second.order);

export function allocateOldestFirst(dues: readonly Due[], amount: Paisa): Allocated {
  const allocations: Allocation[] = [];
  let excess = amount;
  for (const due of dues.toSorted(oldestFirst)) {
    if (excess === 0) break;
    if (due.due <= 0) continue;
    const used = smaller(due.due, excess);
    allocations.push({ lineId: due.lineId, studentId: due.studentId, amount: used });
    excess = paisa(excess - used);
  }
  return { allocations, excess };
}

export type Split = { studentId: string; amount: Paisa };

export function allocateSplits(dues: readonly Due[], splits: readonly Split[]): Allocated {
  const parts = splits.map((split) =>
    allocateOldestFirst(
      dues.filter((due) => due.studentId === split.studentId),
      split.amount,
    ),
  );
  return {
    allocations: parts.flatMap((part) => part.allocations),
    excess: add(...parts.map((part) => part.excess)),
  };
}

export type Posting =
  | { account: 'student'; studentId: string; amount: Paisa; lineId: string }
  | { account: 'credit'; amount: Paisa };

export const paymentPostings = ({ allocations, excess }: Allocated): Posting[] => [
  ...allocations.map(
    (part): Posting => ({
      account: 'student',
      studentId: part.studentId,
      amount: negate(part.amount),
      lineId: part.lineId,
    }),
  ),
  ...(excess > 0 ? [{ account: 'credit', amount: negate(excess) } as const] : []),
];
