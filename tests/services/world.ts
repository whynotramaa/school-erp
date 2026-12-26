import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { createUser } from '@/features/accounts/service';
import { replaceEmailProvider, type EmailProvider, type LookupOutcome, type SendOutcome } from '@/features/notifications/provider';
import { approveFeeTable, setRate } from '@/features/fees/service';
import { feeHeads } from '@/features/fees/tables';
import { addClass, addSection, addYear } from '@/features/school/service';
import { academicYears, classes } from '@/features/school/tables';
import { addStaff, assignTeacher } from '@/features/staff/service';
import { admitStudent } from '@/features/students/service';
import { students } from '@/features/students/tables';
import { staff } from '@/features/staff/tables';
import type { Actor } from '@/shared/access/actor';
import { adDate, addDays, bsMonthOf, bsYearOf, monthStart, today, weekdayOf, type AdDate } from '@/shared/calendar';
import { db } from '@/shared/db';
import { required } from '@/shared/errors';
import { rupees } from '@/shared/money';

let counter = Math.floor(Math.random() * 1_000_000);
export const unique = () => `${(counter += 1)}`;

async function person(role: 'admin' | 'accountant'): Promise<Actor> {
  const userId = await db.transaction((tx) =>
    createUser(tx, {
      name: `Test ${role}`,
      email: `${role}-${randomUUID()}@test.invalid`,
      role,
      passwordHash: 'unused',
      mustChangePassword: false,
    }),
  );
  return { role, userId };
}

export const month = bsMonthOf(today());
export const yearStart = monthStart(month);

export const schoolDay = (from: AdDate = today()): AdDate => (weekdayOf(from) === 6 ? addDays(from, -1) : from);

export async function createWorld() {
  const admin = await person('admin');
  const accountant = await person('accountant');
  const bsYear = bsYearOf(month);
  const [existing] = await db.select().from(academicYears).where(eq(academicYears.bsYear, bsYear));
  const year = existing ?? (await addYear(admin, bsYear));
  const heads = await db.select().from(feeHeads);
  const head = (kind: string) => required(heads.find((row) => row.kind === kind)).id;
  const effectiveFrom = bsMonthOf(year.startsOn);

  const makeClass = async (tuition: number | null) => {
    const position = 1 + (await db.select().from(classes)).length;
    const row = await addClass(admin, { name: `Class ${unique()}`, position });
    const section = await addSection(admin, { yearId: year.id, classId: row.id, name: 'A' });
    if (tuition !== null) {
      await setRate(admin, { feeHeadId: head('tuition'), classId: row.id, amount: rupees(tuition), effectiveFrom });
    }
    return { classId: row.id, sectionId: section.id };
  };

  await setRate(admin, { feeHeadId: head('transport'), classId: null, amount: rupees(500), effectiveFrom });
  const room = await makeClass(900);
  await approveFeeTable(admin);

  let roll = 0;
  const admit = async (changes: Partial<Parameters<typeof admitStudent>[1]> = {}) => {
    roll += 1;
    const tag = unique();
    const id = await admitStudent(admin, {
      name: `Child ${tag}`,
      fatherName: `Father ${tag}`,
      motherName: `Mother ${tag}`,
      phone: '',
      address: '',
      birthDate: adDate('2016-05-05'),
      admittedOn: year.startsOn,
      sectionId: room.sectionId,
      rollNumber: roll,
      usesTransport: false,
      chargeAdmission: false,
      fatherEmail: '',
      motherEmail: '',
      ...changes,
    });
    return required((await db.select().from(students).where(eq(students.id, id)))[0]);
  };

  const teacher = async (sectionId?: string, subjectId: string | null = null): Promise<Actor> => {
    const { id } = await addStaff(admin, {
      name: `Teacher ${unique()}`,
      position: 'Teacher',
      phone: '',
      monthlySalary: rupees(30_000),
      startedOn: year.startsOn,
      teacherAccount: true,
    });
    if (sectionId) await assignTeacher(admin, { staffId: id, sectionId, subjectId });
    const [row] = await db.select().from(staff).where(eq(staff.id, id));
    return { role: 'teacher', userId: required(row?.userId), staffId: id };
  };

  return { admin, accountant, year, head, room, makeClass, admit, teacher };
}

export type World = Awaited<ReturnType<typeof createWorld>>;

type FakeEmail = { to: string; subject: string; key: string; sendAt: Date | null; state: LookupOutcome };

export function fakeEmails() {
  const sent = new Map<string, FakeEmail>();
  const next: { send: SendOutcome['kind'] | 'throw'; cancel: 'answer' | 'timeout' } = { send: 'accepted', cancel: 'answer' };
  const provider: EmailProvider = {
    async send(email, { key, sendAt }) {
      const outcome = next.send;
      if (outcome === 'refused') return { kind: 'refused', message: 'Refused.' };
      if (!sent.has(key)) {
        sent.set(key, { to: email.to, subject: email.subject, key, sendAt, state: sendAt ? 'waiting' : 'sent' });
      }
      if (outcome === 'throw') throw new Error('network');
      if (outcome === 'noAnswer') return { kind: 'noAnswer', message: 'No answer.' };
      return { kind: 'accepted', id: key };
    },
    async cancel(id) {
      if (next.cancel === 'timeout') return 'noAnswer';
      const email = sent.get(id);
      if (!email || email.state !== 'waiting') return 'refused';
      email.state = 'cancelled';
      return 'cancelled';
    },
    async lookup(id) {
      return sent.get(id)?.state ?? 'noAnswer';
    },
  };
  replaceEmailProvider(provider);
  return {
    next,
    all: () => [...sent.values()],
    to: (address: string) => [...sent.values()].filter((email) => email.to === address),
    release: () => {
      for (const email of sent.values()) if (email.state === 'waiting') email.state = 'sent';
    },
  };
}
