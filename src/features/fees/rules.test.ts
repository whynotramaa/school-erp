import { describe, expect, it } from 'vitest';
import { adDate, bsMonth, monthEnd, monthStart, type AdDate } from '@/shared/calendar';
import { paisa, rupees } from '@/shared/money';
import {
  allocateOldestFirst,
  allocateSplits,
  billableIn,
  chooseWaivedStudent,
  draftInvoice,
  rateFor,
  type Due,
  type Sibling,
} from './rules';

const poush = bsMonth(208309);
const magh = bsMonth(208310);

const sibling = (studentId: string, changes: Partial<Sibling> = {}): Sibling => ({
  studentId,
  code: `STU-0000${studentId}`,
  birthDate: adDate('2015-01-01'),
  admittedOn: adDate('2024-04-14'),
  startedOn: adDate('2026-04-14'),
  endedOn: null,
  ...changes,
});

const born = (studentId: string, birthDate: string, changes: Partial<Sibling> = {}) =>
  sibling(studentId, { birthDate: adDate(birthDate), ...changes });

describe('sibling waiver', () => {
  it('needs three active siblings', () => {
    expect(chooseWaivedStudent([sibling('1'), sibling('2')], poush)).toEqual({ kind: 'none' });
  });

  it('picks only the youngest of four', () => {
    const family = [
      born('1', '2010-01-01'),
      born('2', '2019-06-01'),
      born('3', '2013-01-01'),
      born('4', '2016-01-01'),
    ];
    expect(chooseWaivedStudent(family, poush)).toEqual({ kind: 'waived', studentId: '2' });
  });

  it('gives twins to the child admitted later', () => {
    const family = [
      born('1', '2010-01-01'),
      born('2', '2018-01-01', { admittedOn: adDate('2025-06-01') }),
      born('3', '2018-01-01'),
    ];
    expect(chooseWaivedStudent(family, poush)).toEqual({ kind: 'waived', studentId: '2' });
  });

  it('breaks a full tie with the higher student ID', () => {
    const family = [
      born('1', '2010-01-01'),
      born('2', '2018-01-01', { code: 'STU-99999' }),
      born('3', '2018-01-01', { code: 'STU-100000' }),
    ];
    expect(chooseWaivedStudent(family, poush)).toEqual({ kind: 'waived', studentId: '3' });
  });

  it('starts the month after a third sibling joins', () => {
    const joined = sibling('3', { startedOn: adDate('2026-12-20') });
    const family = [sibling('1'), sibling('2'), joined];
    expect(chooseWaivedStudent(family, poush).kind).toBe('none');
    expect(chooseWaivedStudent(family, magh).kind).toBe('waived');
  });

  it('stops the month after a sibling leaves', () => {
    const left = sibling('3', { endedOn: adDate('2026-12-20') });
    const family = [sibling('1'), sibling('2'), left];
    expect(chooseWaivedStudent(family, poush).kind).toBe('waived');
    expect(chooseWaivedStudent(family, magh).kind).toBe('none');
  });

  it('waits when a birth date is missing', () => {
    expect(chooseWaivedStudent([sibling('1'), sibling('2'), sibling('3', { birthDate: null })], poush)).toEqual({
      kind: 'held',
    });
  });
});

describe('billing month', () => {
  const enrolled = (startedOn: AdDate, endedOn: AdDate | null = null) => ({ startedOn, endedOn });
  it('covers a child who joins on the last day or leaves on the first', () => {
    expect(billableIn(poush, enrolled(monthEnd(poush)))).toBe(true);
    expect(billableIn(poush, enrolled(adDate('2026-04-14'), monthStart(poush)))).toBe(true);
    expect(billableIn(magh, enrolled(adDate('2026-04-14'), monthEnd(poush)))).toBe(false);
  });
});

describe('invoice draft', () => {
  const facts = {
    tuitionHeadId: 'tuition',
    tuition: rupees(900),
    transportHeadId: 'transport',
    transport: rupees(500),
    usesTransport: true,
    charges: [],
    waiver: { kind: 'none' } as const,
    studentId: '1',
  };

  it('totals 3,700 for the sample family of three', () => {
    const waiver = { kind: 'waived', studentId: 'youngest' } as const;
    const drafts = [
      draftInvoice({ ...facts, waiver, studentId: 'youngest' }),
      draftInvoice({ ...facts, waiver, studentId: 'middle', tuition: rupees(1000) }),
      draftInvoice({ ...facts, waiver, studentId: 'eldest', tuition: rupees(1200) }),
    ];
    const total = drafts.reduce((sum, draft) => sum + (draft.kind === 'ready' ? draft.total : 0), 0);
    expect(total).toBe(rupees(3700));
  });

  it('waits for missing rates', () => {
    expect(draftInvoice({ ...facts, tuition: null }).kind).toBe('held');
    expect(draftInvoice({ ...facts, transport: null }).kind).toBe('held');
    expect(draftInvoice({ ...facts, transport: null, usesTransport: false }).kind).toBe('ready');
  });
});

it('uses the newest rate that has started, for the class first', () => {
  const rates = [
    { feeHeadId: 'a', classId: null, amount: rupees(1), effectiveFrom: bsMonth(208301) },
    { feeHeadId: 'a', classId: 'one', amount: rupees(2), effectiveFrom: bsMonth(208301) },
    { feeHeadId: 'a', classId: 'one', amount: rupees(3), effectiveFrom: bsMonth(208310) },
  ];
  expect(rateFor(rates, 'a', 'one', poush)).toBe(rupees(2));
  expect(rateFor(rates, 'a', 'one', magh)).toBe(rupees(3));
  expect(rateFor(rates, 'a', 'two', magh)).toBe(rupees(1));
  expect(rateFor(rates, 'b', 'one', magh)).toBeNull();
});

describe('allocation', () => {
  const due = (lineId: string, studentId: string, month: number, amount: number): Due => ({
    lineId,
    studentId,
    month: bsMonth(month),
    order: lineId,
    due: rupees(amount),
  });
  const dues = [due('b', 'one', 208309, 900), due('a', 'two', 208308, 500), due('c', 'two', 208309, 700)];

  it('pays the oldest first and stops when the money runs out', () => {
    expect(allocateOldestFirst(dues, rupees(600))).toEqual({
      allocations: [
        { lineId: 'a', studentId: 'two', amount: rupees(500) },
        { lineId: 'b', studentId: 'one', amount: rupees(100) },
      ],
      excess: 0,
    });
  });

  it('keeps an overpayment as credit', () => {
    expect(allocateOldestFirst(dues, rupees(2500)).excess).toBe(rupees(400));
  });

  it('respects a split chosen by the accountant', () => {
    const result = allocateSplits(dues, [
      { studentId: 'one', amount: rupees(1000) },
      { studentId: 'two', amount: paisa(1) },
    ]);
    expect(result.excess).toBe(rupees(100));
    expect(result.allocations.map((part) => part.lineId)).toEqual(['b', 'a']);
  });
});
