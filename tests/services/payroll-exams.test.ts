import { and, eq, gte, lte } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { addSubject, addTerm, correctMark, getMarkSheet, publishResults, returnSheet, saveMarks, setExamSubject } from '@/features/exams/service';
import { classReportCards, ownReportCards } from '@/features/exams/queries';
import { examSubjects, examTerms, subjects } from '@/features/exams/tables';
import { addCategory, listCategories, recordExpense, voidExpense } from '@/features/expenses/service';
import { expenses } from '@/features/expenses/tables';
import { approveRun, createRun, getRun, giveAdvance, listAdvances, markPaid, setItem } from '@/features/payroll/service';
import { cashFlow, collectionsAndExpenses, profitAndLoss } from '@/features/reports/queries';
import { addStaff, issueCard, scanCard, setStaffDay } from '@/features/staff/service';
import { staff, staffAttendance } from '@/features/staff/tables';
import type { Actor } from '@/shared/access/actor';
import { monthEnd, monthStart, shiftMonth, today } from '@/shared/calendar';
import { db } from '@/shared/db';
import { required } from '@/shared/errors';
import { rupees } from '@/shared/money';
import { createWorld, month, unique, type World } from './world';

let world: World;
const lastMonth = shiftMonth(month, -1);

beforeAll(async () => {
  world = await createWorld();
});

describe('payroll', () => {
  it('waits for decisions, then locks the month', async () => {
    const { id: staffId } = await addStaff(world.admin, {
      name: 'Sita Teacher',
      position: 'Teacher',
      phone: '',
      monthlySalary: rupees(30_000),
      startedOn: monthStart(lastMonth),
      teacherAccount: false,
    });
    await giveAdvance(world.admin, { staffId, amount: rupees(5000), paidOn: today(), mode: 'cash', note: '' });
    const runId = await createRun(world.admin, lastMonth);
    const draft = await getRun(world.admin, runId);
    expect(draft.undecided.filter((day) => day.staffId === staffId).length).toBeGreaterThan(20);
    await expect(approveRun(world.admin, runId)).rejects.toThrow('paid or unpaid');

    const mine = draft.undecided.filter((day) => day.staffId === staffId);
    const [first, second] = mine;
    const base = { staffId, arrivedAt: '', departedAt: '', note: '' };
    await setStaffDay(world.admin, { ...base, date: required(first).date, dayPart: 'absent', payDecision: 'unpaid' });
    await setStaffDay(world.admin, { ...base, date: required(second).date, dayPart: 'half', payDecision: 'unpaid' });
    await db
      .update(staffAttendance)
      .set({ dayPart: 'full', payDecision: 'paid' })
      .where(
        and(
          eq(staffAttendance.payDecision, 'undecided'),
          gte(staffAttendance.date, monthStart(lastMonth)),
          lte(staffAttendance.date, monthEnd(lastMonth)),
        ),
      );
    const change = { runId, staffId, otherNote: 'Uniform', otherDeduction: rupees(500) };
    await expect(setItem(world.admin, { ...change, advanceRecovery: rupees(6000) })).rejects.toThrow('still owed');
    await setItem(world.admin, { ...change, advanceRecovery: rupees(2000) });
    await approveRun(world.admin, runId);
    const approved = await getRun(world.admin, runId);
    const item = required(approved.items.find((row) => row.staffId === staffId));
    expect(item).toMatchObject({ unpaidHalfDays: 3, absenceDeduction: rupees(1500), netPay: rupees(26_000) });
    expect((await listAdvances(world.admin))[0]?.remaining).toBe(rupees(3000));

    await expect(setStaffDay(world.admin, { ...base, date: required(first).date, dayPart: 'full', payDecision: 'paid' })).rejects.toThrow('locked');
    await expect(setItem(world.admin, { ...change, advanceRecovery: rupees(0) })).rejects.toThrow('locked');
    const before = await cashFlow(world.admin, today(), today());
    await markPaid(world.admin, runId, today());
    const after = await cashFlow(world.admin, today(), today());
    expect(after.salaries).toBeGreaterThanOrEqual(rupees(26_000));
    expect(before.net - after.net).toBe(after.salaries);
    const report = await profitAndLoss(world.admin, lastMonth);
    expect(report.salaries).toBeGreaterThanOrEqual(rupees(28_000));
  });

  it('cannot be approved before the month ends', async () => {
    const runId = await createRun(world.admin, month);
    await expect(approveRun(world.admin, runId)).rejects.toThrow('has not ended');
  });

  it('is hidden from the accountant', async () => {
    await expect(createRun(world.accountant, month)).rejects.toThrow('do not have access');
    await expect(cashFlow(world.accountant, today(), today())).rejects.toThrow('do not have access');
    await expect(profitAndLoss(world.accountant, month)).rejects.toThrow('do not have access');
    await expect(collectionsAndExpenses(world.accountant, today(), today())).resolves.not.toHaveProperty('salaries');
  });
});

it('staff cards record arrival, ignore a repeat, and stop when replaced', async () => {
  const { id } = await addStaff(world.admin, {
    name: 'Card holder',
    position: 'Helper',
    phone: '',
    monthlySalary: rupees(10_000),
    startedOn: world.year.startsOn,
    teacherAccount: false,
  });
  const old = await issueCard(world.admin, id);
  expect((await scanCard(world.accountant, old.token)).kind).toBe('arrival');
  expect((await scanCard(world.accountant, old.token)).kind).toBe('arrival');
  await db.update(staffAttendance).set({ arrivedAt: new Date(Date.now() - 3_600_000) }).where(eq(staffAttendance.staffId, id));
  expect((await scanCard(world.accountant, old.token)).kind).toBe('departure');
  await issueCard(world.admin, id);
  await expect(scanCard(world.accountant, old.token)).rejects.toThrow('not active');
  expect((await db.select().from(staff).where(eq(staff.id, id)))[0]?.cardTokenHash).not.toBe(old.token);
});

it('a cancelled expense leaves the reports', async () => {
  await addCategory(world.accountant, `Stationery ${unique()}`);
  const [category] = await listCategories();
  const before = await collectionsAndExpenses(world.admin, today(), today());
  await recordExpense(world.accountant, { date: today(), categoryId: required(category).id, amount: rupees(120), mode: 'cash', note: '', photo: '' });
  expect((await collectionsAndExpenses(world.admin, today(), today())).expenses - before.expenses).toBe(rupees(120));
  const [row] = await db.select().from(expenses).where(eq(expenses.amount, rupees(120)));
  await expect(voidExpense(world.accountant, required(row).id, 'Typo')).rejects.toThrow('do not have access');
  await voidExpense(world.admin, required(row).id, 'Typo');
  expect((await collectionsAndExpenses(world.admin, today(), today())).expenses).toBe(before.expenses);
});

describe('exams', () => {
  it('go from draft to published, and a correction updates every rank', async () => {
    const { classId, sectionId } = await world.makeClass(null);
    const pupils = [];
    for (let index = 0; index < 3; index += 1) pupils.push(await world.admit({ sectionId }));
    const [a, b, c] = pupils.map((pupil) => pupil.id) as [string, string, string];
    await addTerm(world.admin, { yearId: world.year.id, name: `Term ${unique()}`, startsOn: world.year.startsOn, endsOn: today() });
    const terms = await db.select().from(examTerms);
    const termId = required(terms.at(-1)).id;
    const subjectName = `Science ${unique()}`;
    await addSubject(world.admin, subjectName);
    const [subject] = await db.select().from(subjects).where(eq(subjects.name, subjectName));
    const subjectId = required(subject).id;
    await setExamSubject(world.admin, { termId, classId, subjectId, theoryFull: 75, theoryPass: 27, practicalFull: 25, practicalPass: 10 });
    const [paper] = await db.select().from(examSubjects).where(eq(examSubjects.termId, termId));
    const examSubjectId = required(paper).id;
    const teacher = await world.teacher(sectionId, subjectId);
    const outsider = await world.teacher(sectionId);
    const sheet = { examSubjectId, sectionId };
    await expect(getMarkSheet(outsider, examSubjectId, sectionId)).rejects.toThrow('Not found');

    const entries = (first: string) => [
      { studentId: a, theory: first, practical: '20' },
      { studentId: b, theory: '60', practical: '20' },
      { studentId: c, theory: 'AB', practical: '0' },
    ];
    await saveMarks(teacher, { ...sheet, submit: false, entries: entries('') });
    await expect(saveMarks(teacher, { ...sheet, submit: true, entries: entries('') })).rejects.toThrow('no theory mark');
    await expect(saveMarks(teacher, { ...sheet, submit: false, entries: entries('76') })).rejects.toThrow('0 to 75');
    await expect(publishResults(world.admin, termId, classId)).rejects.toThrow('not submitted');
    await saveMarks(teacher, { ...sheet, submit: true, entries: entries('50') });
    await expect(saveMarks(teacher, { ...sheet, submit: false, entries: entries('75') })).rejects.toThrow('submitted');

    const saved = await getMarkSheet(teacher, examSubjectId, sectionId);
    expect(saved.students.find((pupil) => pupil.id === c)).toMatchObject({
      theory: { kind: 'absent' },
      practical: { kind: 'scored', hundredths: 0 },
    });

    const parent: Actor = { role: 'parent', userId: 'p', familyIds: [required(pupils[0]).familyId] };
    expect(await ownReportCards(parent)).toHaveLength(0);
    expect(await publishResults(world.admin, termId, classId)).toEqual({ cards: 3 });
    expect(await publishResults(world.admin, termId, classId)).toEqual({ cards: 0 });
    await expect(returnSheet(world.admin, examSubjectId, sectionId)).rejects.toThrow('published');
    const ranks = async () =>
      Object.fromEntries((await classReportCards(world.admin, termId, classId)).map((card) => [card.studentId, card.content.rank]));
    expect(await ranks()).toEqual({ [a]: 2, [b]: 1, [c]: null });
    expect(await correctMark(world.admin, { examSubjectId, studentId: a, component: 'theory', value: '70', reason: 'Added wrongly' })).toBe(2);
    expect(await ranks()).toEqual({ [a]: 1, [b]: 2, [c]: null });
    expect(await ownReportCards(parent)).toMatchObject([{ version: 2, studentId: a }]);
    await expect(publishResults(teacher, termId, classId)).rejects.toThrow('do not have access');
  });
});
