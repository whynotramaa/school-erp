import { randomUUID } from 'node:crypto';
import { eq, inArray, sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { linkStudent } from '@/features/families/service';
import { creditOf, linesOf } from '@/features/fees/ledger';
import { getFamilyAccount, getReceipt } from '@/features/fees/queries';
import {
  addCharges,
  importOpeningBalances,
  issueFamilyInvoices,
  markPrinted,
  postPayment,
  reverseCharge,
  reversePayment,
  runInvoices,
  setRate,
  studentBalance,
} from '@/features/fees/service';
import { invoices, ledgerEntries, receipts } from '@/features/fees/tables';
import { submitEntry } from '@/features/sync/service';
import { students } from '@/features/students/tables';
import { adDate } from '@/shared/calendar';
import { db } from '@/shared/db';
import { required } from '@/shared/errors';
import { paisa, rupees } from '@/shared/money';
import { createWorld, month, type World } from './world';

let world: World;

beforeAll(async () => {
  world = await createWorld();
});

const pay = async (familyId: string, amount: number, splits: { studentId: string; amount: number }[] | null = null) => {
  const members = await db.select().from(students).where(eq(students.familyId, familyId));
  const outcome = await db.transaction((tx) =>
    postPayment(
      tx,
      world.accountant,
      {
        familyId,
        studentIds: members.map((member) => member.id),
        amount: rupees(amount),
        mode: 'cash',
        reference: '',
        splits: splits?.map((split) => ({ studentId: split.studentId, amount: rupees(split.amount) })) ?? null,
      },
      { recordedAt: new Date(), syncOperationId: null },
    ),
  );
  if (outcome.kind !== 'posted') throw new Error(outcome.reason);
  return getReceipt(world.accountant, outcome.receiptId);
};

const expectBalanced = async (familyId: string) => {
  const members = await db.select().from(students).where(eq(students.familyId, familyId));
  const lines = await linesOf(
    db,
    members.map((member) => member.id),
  );
  for (const member of members) {
    const due = lines.filter((line) => line.studentId === member.id).reduce((total, line) => total + line.due, 0);
    expect(await studentBalance(db, member.id)).toBe(due);
  }
  const [credit] = await db
    .select({ total: sql<string>`coalesce(-sum(${ledgerEntries.amount}), 0)` })
    .from(ledgerEntries)
    .where(sql`${ledgerEntries.familyId} in (select id from families where id = ${familyId} or merged_into = ${familyId})`);
  expect(await creditOf(db, familyId)).toBe(Number(credit?.total));
};

const sampleFamily = async () => {
  const two = await world.makeClass(1000);
  const four = await world.makeClass(1200);
  const youngest = await world.admit({ birthDate: adDate('2019-01-01'), usesTransport: true });
  const middle = await world.admit({ birthDate: adDate('2017-01-01'), usesTransport: true, sectionId: two.sectionId });
  const eldest = await world.admit({ birthDate: adDate('2014-01-01'), usesTransport: true, sectionId: four.sectionId });
  await linkStudent(world.admin, middle.id, youngest.familyId, 'Siblings');
  await linkStudent(world.admin, eldest.id, youngest.familyId, 'Siblings');
  return { familyId: youngest.familyId, youngest, middle, eldest };
};

describe('invoices', () => {
  it('charge the sample family 3,700 and never twice', async () => {
    const { familyId } = await sampleFamily();
    expect(await issueFamilyInvoices(world.accountant, month, familyId)).toBe(3);
    expect(await issueFamilyInvoices(world.accountant, month, familyId)).toBe(0);
    const receipt = await pay(familyId, 3700);
    expect(receipt.content.total).toBe(rupees(3700));
    expect(receipt.content.children.reduce((total, child) => total + child.waiver, 0)).toBe(rupees(900));
    expect(receipt.content.remaining).toBe(0);
    await expectBalanced(familyId);
  });

  it('issue once when two people run the month together', async () => {
    const child = await world.admit();
    const issued = await Promise.all(
      Array.from({ length: 6 }, () => issueFamilyInvoices(world.accountant, month, child.familyId)),
    );
    expect(issued.reduce((total, count) => total + count, 0)).toBe(1);
    expect(await studentBalance(db, child.id)).toBe(rupees(900));
  });

  it('wait until the Principal approves a changed fee table', async () => {
    const extra = await world.makeClass(100);
    expect(extra.classId).toBeTruthy();
    await expect(runInvoices(world.accountant, month)).rejects.toThrow('Principal must approve');
  });

  it('bill a one-off charge once', async () => {
    const child = await world.admit();
    const charge = {
      target: 'student' as const,
      studentId: child.id,
      classId: null,
      feeHeadId: world.head('exam'),
      amount: rupees(250),
      month,
      description: 'First term exam',
    };
    await addCharges(world.accountant, charge);
    await expect(addCharges(world.accountant, charge)).rejects.toThrow('already been added');
    await issueFamilyInvoices(world.accountant, month, child.familyId);
    expect(await studentBalance(db, child.id)).toBe(rupees(1150));
  });

  it('hold a class with no rate', async () => {
    const blank = await world.makeClass(null);
    const child = await world.admit({ sectionId: blank.sectionId });
    expect(await issueFamilyInvoices(world.accountant, month, child.familyId)).toBe(0);
  });
});

describe('payments', () => {
  it('take part of a bill and leave the rest due', async () => {
    const child = await world.admit();
    await issueFamilyInvoices(world.accountant, month, child.familyId);
    const receipt = await pay(child.familyId, 400);
    expect(receipt.content.remaining).toBe(rupees(500));
    await expectBalanced(child.familyId);
  });

  it('keep an overpayment and use it on the next invoice', async () => {
    const child = await world.admit();
    const receipt = await pay(child.familyId, 1000);
    expect(receipt.content.credit).toBe(rupees(1000));
    await issueFamilyInvoices(world.accountant, month, child.familyId);
    expect(await studentBalance(db, child.id)).toBe(0);
    expect(await creditOf(db, child.familyId)).toBe(rupees(100));
    await expectBalanced(child.familyId);
  });

  it('undo a reversed payment, including credit already used', async () => {
    const child = await world.admit();
    const receipt = await pay(child.familyId, 1000);
    await issueFamilyInvoices(world.accountant, month, child.familyId);
    await reversePayment(world.admin, receipt.paymentId, 'Cheque returned');
    expect(await studentBalance(db, child.id)).toBe(rupees(900));
    expect(await creditOf(db, child.familyId)).toBe(0);
    await expect(reversePayment(world.admin, receipt.paymentId, 'Again')).rejects.toThrow('already been reversed');
    expect((await getReceipt(world.accountant, receipt.id)).reversedOn).not.toBeNull();
    await expectBalanced(child.familyId);
  });

  it('return the money as credit when a paid charge is reversed', async () => {
    const child = await world.admit();
    await issueFamilyInvoices(world.accountant, month, child.familyId);
    await pay(child.familyId, 900);
    const [line] = await linesOf(db, [child.id]);
    await reverseCharge(world.admin, required(line).lineId, 'Wrong class');
    expect(await studentBalance(db, child.id)).toBe(0);
    expect(await creditOf(db, child.familyId)).toBe(rupees(900));
    await expectBalanced(child.familyId);
  });

  it('follow the split the accountant chose', async () => {
    const { familyId, eldest, middle } = await sampleFamily();
    await issueFamilyInvoices(world.accountant, month, familyId);
    await pay(familyId, 1700, [{ studentId: eldest.id, amount: 1700 }]);
    expect(await studentBalance(db, eldest.id)).toBe(0);
    expect(await studentBalance(db, middle.id)).toBe(rupees(1500));
    await expectBalanced(familyId);
  });

  it('keep credit when an only child joins a sibling family', async () => {
    const first = await world.admit();
    const second = await world.admit();
    const paid = await pay(second.familyId, 2000);
    await linkStudent(world.admin, second.id, first.familyId, 'Siblings');
    expect(await creditOf(db, first.familyId)).toBe(rupees(2000));
    await issueFamilyInvoices(world.accountant, month, first.familyId);
    expect(await creditOf(db, first.familyId)).toBe(rupees(200));
    await reversePayment(world.admin, paid.paymentId, 'Mistake');
    expect(await studentBalance(db, first.id)).toBe(rupees(900));
    await expectBalanced(first.familyId);
  });

  it('give each payment one number with no gaps', async () => {
    const child = await world.admit();
    const paid = await Promise.all(Array.from({ length: 12 }, () => pay(child.familyId, 10)));
    const numbers = paid.map((receipt) => Number(receipt.number.split('-')[2])).toSorted((a, b) => a - b);
    expect(new Set(numbers).size).toBe(12);
    expect(required(numbers.at(-1)) - required(numbers[0])).toBe(11);
  });

  it('mark every print after the first as a copy', async () => {
    const child = await world.admit();
    const receipt = await pay(child.familyId, 10);
    expect(await markPrinted(world.accountant, receipt.id)).toEqual({ copy: false });
    expect(await markPrinted(world.accountant, receipt.id)).toEqual({ copy: true });
  });
});

describe('offline payments', () => {
  const entry = (child: { id: string; familyId: string }, amount: number) => ({
    v: 1 as const,
    id: randomUUID(),
    userId: world.accountant.userId,
    recordedAt: new Date(),
    kind: 'payment' as const,
    payload: { familyId: child.familyId, studentIds: [child.id], amount, mode: 'cash', reference: '', splits: null },
  });

  it('post once when sent five times', async () => {
    const child = await world.admit();
    const saved = entry(child, 50_000);
    const results = await Promise.all(Array.from({ length: 5 }, () => submitEntry(world.accountant, saved)));
    expect(new Set(results.map(({ result }) => result.message)).size).toBe(1);
    expect(await creditOf(db, child.familyId)).toBe(50_000);
  });

  it('refuse a changed entry that reuses an ID', async () => {
    const child = await world.admit();
    const saved = entry(child, 50_000);
    await submitEntry(world.accountant, saved);
    const changed = { ...saved, payload: { ...saved.payload, amount: 60_000 } };
    await expect(submitEntry(world.accountant, changed)).rejects.toThrow('does not match');
  });

  it('follow a child who moved before the sync', async () => {
    const first = await world.admit();
    const second = await world.admit();
    const saved = entry(second, 50_000);
    await linkStudent(world.admin, second.id, first.familyId, 'Siblings');
    expect((await submitEntry(world.accountant, saved)).result.outcome).toBe('applied');
    expect(await creditOf(db, first.familyId)).toBe(50_000);
  });

  it('ask the Admin when the children are now in different families', async () => {
    const first = await world.admit();
    const second = await world.admit();
    const saved = entry(first, 50_000);
    const mixed = { ...saved, payload: { ...saved.payload, studentIds: [first.id, second.id] } };
    expect((await submitEntry(world.accountant, mixed)).result.outcome).toBe('needsReview');
  });

  it('let only the owner or an Admin submit a stuck entry', async () => {
    const child = await world.admit();
    const other = { role: 'accountant' as const, userId: 'someone-else' };
    const saved = entry(child, 50_000);
    await expect(submitEntry(other, saved)).rejects.toThrow('another person');
    expect((await submitEntry(world.admin, saved)).result.outcome).toBe('applied');
  });
});

it('opening balances become dues and credit once', async () => {
  const child = await world.admit();
  const rows = [{ code: child.code, dues: rupees(300), advance: rupees(2000) }];
  await importOpeningBalances(world.admin, { rows });
  await expect(importOpeningBalances(world.admin, { rows })).rejects.toThrow('already has an opening balance');
  await issueFamilyInvoices(world.accountant, month, child.familyId);
  expect(await studentBalance(db, child.id)).toBe(0);
  expect(await creditOf(db, child.familyId)).toBe(rupees(800));
  await expectBalanced(child.familyId);
});

it('balances stay equal to unpaid lines through random work', async () => {
  const children = [await world.admit(), await world.admit(), await world.admit()];
  const familyId = required(children[0]).familyId;
  for (const child of children.slice(1)) await linkStudent(world.admin, child.id, familyId, 'Siblings');
  const paid: string[] = [];
  let seed = 7;
  const random = (limit: number) => (seed = (seed * 48_271) % 2_147_483_647) % limit;
  await issueFamilyInvoices(world.accountant, month, familyId);
  for (let step = 0; step < 40; step += 1) {
    const choice = random(4);
    const payment = paid[random(Math.max(1, paid.length))];
    const lines = await linesOf(db, children.map((child) => child.id));
    const line = lines[random(Math.max(1, lines.length))];
    if (choice <= 1) paid.push((await pay(familyId, 1 + random(900))).paymentId);
    else if (choice === 2 && payment) {
      paid.splice(paid.indexOf(payment), 1);
      await reversePayment(world.admin, payment, 'Random reversal');
    } else if (choice === 3 && line && step % 8 === 0) await reverseCharge(world.admin, line.lineId, 'Random reversal');
    await expectBalanced(familyId);
  }
});

it('people without the right role are refused', async () => {
  const child = await world.admit();
  const receipt = await pay(child.familyId, 10);
  const teacher = await world.teacher();
  const stranger = { role: 'parent' as const, userId: 'x', familyIds: [randomUUID()] };
  await expect(reversePayment(world.accountant, receipt.paymentId, 'No')).rejects.toThrow('do not have access');
  await expect(getFamilyAccount(teacher, child.familyId)).rejects.toThrow('do not have access');
  await expect(getReceipt(stranger, receipt.id)).rejects.toThrow('Not found');
  await expect(
    setRate(world.accountant, { feeHeadId: world.head('tuition'), classId: null, amount: paisa(1), effectiveFrom: month }),
  ).rejects.toThrow('do not have access');
});

it('the app cannot rewrite posted history', async () => {
  const child = await world.admit();
  await issueFamilyInvoices(world.accountant, month, child.familyId);
  const denied = { cause: { code: '42501' } };
  await expect(db.update(ledgerEntries).set({ amount: paisa(1) }).where(eq(ledgerEntries.studentId, child.id))).rejects.toMatchObject(denied);
  await expect(db.delete(ledgerEntries).where(eq(ledgerEntries.studentId, child.id))).rejects.toMatchObject(denied);
  await expect(db.delete(invoices).where(inArray(invoices.studentId, [child.id]))).rejects.toMatchObject(denied);
  await expect(db.update(receipts).set({ number: 'REC-1' })).rejects.toMatchObject(denied);
});
