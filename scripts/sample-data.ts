import { randomUUID } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import type { Role } from '../src/shared/access/actor';
import { requireEnvironment } from './environment';

const { hostname } = new URL(requireEnvironment('DATABASE_URL'));
if (!['127.0.0.1', 'localhost'].includes(hostname)) throw new Error('Sample data only goes into a database on this computer.');

const { eq } = await import('drizzle-orm');
const { createUser } = await import('../src/features/accounts/service');
const { account, user } = await import('../src/features/accounts/tables');
const { recordExpense, addCategory, listCategories } = await import('../src/features/expenses/service');
const { addSubject, addTerm, publishResults, saveMarks, setExamSubject } = await import('../src/features/exams/service');
const { listSubjects, listTerms, getTerm } = await import('../src/features/exams/queries');
const { decideSuggestion, addGuardian } = await import('../src/features/families/service');
const { listSuggestions } = await import('../src/features/families/queries');
const { guardians } = await import('../src/features/families/tables');
const { approveFeeTable, runInvoices, setRate } = await import('../src/features/fees/service');
const { feeTable } = await import('../src/features/fees/queries');
const { addClass, addHoliday, addSection, addYear } = await import('../src/features/school/service');
const { addStaff, assignTeacher, setStaffDay } = await import('../src/features/staff/service');
const { getStaff } = await import('../src/features/staff/queries');
const { admitStudent } = await import('../src/features/students/service');
const { getStudent, rosterOn } = await import('../src/features/students/queries');
const { submitEntry } = await import('../src/features/sync/service');
const { adDate, addDays, bsMonthOf, bsYearOf, monthStart, today, weekdayOf } = await import('../src/shared/calendar');
const { db } = await import('../src/shared/db');
const { required } = await import('../src/shared/errors');
const { rupees } = await import('../src/shared/money');

const samplePassword = 'sample-school-1';
const passwordHash = await hashPassword(samplePassword);

if ((await db.$count(user)) > 0) throw new Error('This database already has accounts.');

const person = async <Name extends Role>(role: Name, name: string) => {
  const userId = await db.transaction((tx) =>
    createUser(tx, { name, email: `${role}@sample.invalid`, role, passwordHash, mustChangePassword: false }),
  );
  return { role, userId };
};

const admin = await person('admin', 'Gita Sample');
const accountant = await person('accountant', 'Hari Sample');

const date = today();
const month = bsMonthOf(date);
const year = await addYear(admin, bsYearOf(month));
const { heads } = await feeTable(admin);
const headId = (kind: string) => required(heads.find((head) => head.kind === kind)).id;
const effectiveFrom = bsMonthOf(year.startsOn);

const tuition: Record<number, number> = { 1: 900, 2: 1000, 3: 1100, 4: 1200, 5: 1300 };
const sections: Awaited<ReturnType<typeof addSection>>[] = [];
for (const [position, amount] of Object.entries(tuition)) {
  const row = await addClass(admin, { name: `Class ${position}`, position: Number(position) });
  sections.push(await addSection(admin, { yearId: year.id, classId: row.id, name: 'A' }));
  await setRate(admin, { feeHeadId: headId('tuition'), classId: row.id, amount: rupees(amount), effectiveFrom });
}
await setRate(admin, { feeHeadId: headId('transport'), classId: null, amount: rupees(500), effectiveFrom });
await approveFeeTable(admin);
const sectionOf = (position: number) => required(sections[position - 1]);

const givenNames = ['Aarav', 'Asmita', 'Bibek', 'Binita', 'Dipesh', 'Elina', 'Gaurav', 'Isha', 'Kiran', 'Laxmi', 'Manish', 'Nisha', 'Prabin', 'Puja', 'Rabin', 'Rekha', 'Sagar', 'Sarita', 'Sunil', 'Usha'];
const surnames = ['Yadav', 'Thapa', 'Shrestha', 'Mahato', 'Karki', 'Jha', 'Gurung', 'Sah', 'Tamang', 'Adhikari'];
let admitted = 0;

const admit = async (position: number, rollNumber: number, name: string, father: string, mother: string, birthDate: string, email = '') => {
  admitted += 1;
  return admitStudent(admin, {
    name,
    fatherName: father,
    motherName: mother,
    phone: `9800${String(admitted).padStart(6, '0')}`,
    address: 'Hanspur, Dhanusha',
    birthDate: adDate(birthDate),
    admittedOn: year.startsOn,
    sectionId: sectionOf(position).id,
    rollNumber,
    usesTransport: email !== '' || rollNumber % 3 === 0,
    chargeAdmission: false,
    fatherEmail: email,
    motherEmail: '',
  });
};

for (const [position, size] of [40, 12, 10, 10, 8].entries()) {
  for (let roll = 2; roll <= size; roll += 1) {
    const surname = surnames[(roll + position) % surnames.length] ?? '';
    const name = `${givenNames[(roll * 3 + position) % givenNames.length]} ${surname}`;
    await admit(position + 1, roll, name, `Ram ${surname} ${position}${roll}`, `Maya ${surname} ${position}${roll}`, `${2019 - position}-0${1 + (roll % 9)}-12`);
  }
}

const eldest = await admit(4, 1, 'Anita Sharma', 'Ramesh Sharma', 'Sunita Sharma', '2015-04-10', 'parent@sample.invalid');
await admit(2, 1, 'Bikash Sharma', 'Ramesh Sharma', 'Sunita Sharma', '2017-06-02', 'parent@sample.invalid');
await admit(1, 1, 'Chandani Sharma', 'Ramesh  sharma', 'Sunita Sharma', '2019-08-21', 'parent@sample.invalid');
for (const suggestion of await listSuggestions(admin)) await decideSuggestion(admin, suggestion.id, 'confirmed');
await admit(3, 1, 'Deepa Karn', 'Mohan Karn', 'Sita Karn', '2016-02-11');
await admit(5, 1, 'Eshan Karn', 'Mohan Karn', 'Sita Karn', '2014-01-20');

const { familyId } = await getStudent(admin, eldest);
await addGuardian(admin, { familyId, name: 'Sunita Sharma', email: 'mother@sample.invalid', phone: '9800000999' });
const parent = await person('parent', 'Ramesh Sharma');
await db.update(guardians).set({ userId: parent.userId }).where(eq(guardians.email, 'parent@sample.invalid'));

for (const name of ['English', 'Mathematics', 'Nepali', 'Science']) await addSubject(admin, name);
const subjects = await listSubjects();

const hire = async (name: string, position: string, salary: number, teacherAccount: boolean) => {
  const { id } = await addStaff(admin, { name, position, phone: '9811000000', monthlySalary: rupees(salary), startedOn: year.startsOn, teacherAccount });
  return getStaff(admin, id);
};
const teacher = await hire('Mina Sample', 'Teacher', 28000, true);
await hire('Bishnu Sample', 'Office helper', 16000, false);
const teacherUserId = required(teacher.userId);
await db.update(account).set({ password: passwordHash }).where(eq(account.userId, teacherUserId));
await db.update(user).set({ mustChangePassword: false }).where(eq(user.id, teacherUserId));
await assignTeacher(admin, { staffId: teacher.id, sectionId: sectionOf(1).id, subjectId: null });
for (const subject of subjects) await assignTeacher(admin, { staffId: teacher.id, sectionId: sectionOf(1).id, subjectId: subject.id });
const teacherActor = { role: 'teacher' as const, userId: teacherUserId, staffId: teacher.id };

const holiday = addDays(date, 10);
if (holiday <= year.endsOn) await addHoliday(admin, { date: holiday, name: 'Sample holiday' });

const openDay = weekdayOf(date) === 6 ? addDays(date, -1) : date;
const pastDays = [1, 2, 3, 4, 5, 6].map((back) => addDays(openDay, -back)).filter((day) => weekdayOf(day) !== 6 && day >= year.startsOn);
for (const [index, day] of pastDays.entries()) {
  const roster = await rosterOn(sectionOf(1).id, day);
  await submitEntry(teacherActor, {
    v: 1,
    id: randomUUID(),
    userId: teacherUserId,
    recordedAt: new Date(`${day}T10:15:00+05:45`),
    kind: 'attendance',
    payload: {
      sectionId: sectionOf(1).id,
      date: day,
      marks: roster.map((student) => ({ studentId: student.id, status: (student.rollNumber + index) % 11 === 0 ? 'absent' : 'present' })),
    },
  });
  await setStaffDay(admin, { staffId: teacher.id, date: day, dayPart: 'full', payDecision: 'paid', arrivedAt: '09:40', departedAt: '16:10', note: '' });
}

await runInvoices(admin, month);
const members = (await rosterOn(sectionOf(2).id, date)).filter((student) => student.rollNumber > 1).slice(0, 6);
for (const [index, member] of members.entries()) {
  const payer = await getStudent(admin, member.id);
  await submitEntry(accountant, {
    v: 1,
    id: randomUUID(),
    userId: accountant.userId,
    recordedAt: new Date(`${addDays(date, -index)}T10:30:00+05:45`),
    kind: 'payment',
    payload: {
      familyId: payer.familyId,
      studentIds: [payer.id],
      amount: rupees(500 + index * 250),
      mode: index % 2 === 0 ? 'cash' : 'esewa',
      reference: index % 2 === 0 ? '' : `SAMPLE${index}`,
      splits: null,
    },
  });
}

for (const name of ['Books', 'Electricity', 'Repairs']) await addCategory(admin, name);
const categories = await listCategories();
const spending = [
  { category: 'Books', back: 0, amount: 1850, note: 'Exercise books' },
  { category: 'Repairs', back: 2, amount: 2400, note: 'Tap in the wash room' },
  { category: 'Electricity', back: 4, amount: 3150, note: 'Electricity bill' },
  { category: 'Books', back: 5, amount: 900, note: 'Library covers' },
];
for (const { category, back, amount, note } of spending) {
  const { id: categoryId } = required(categories.find((row) => row.name === category));
  await recordExpense(accountant, { date: addDays(date, -back), categoryId, amount: rupees(amount), mode: 'cash', note, photo: '' });
}

const examEnd = pastDays.at(-1) ?? date;
await addTerm(admin, { yearId: year.id, name: 'First term', startsOn: monthStart(month) > examEnd ? examEnd : monthStart(month), endsOn: examEnd });
await addTerm(admin, { yearId: year.id, name: 'Second term', startsOn: date, endsOn: date });
const terms = await listTerms(admin);
const termNamed = (name: string) => required(terms.find((term) => term.name === name)).id;
const classId = sectionOf(1).classId;
for (const [index, subject] of subjects.entries()) {
  const practical = index % 2 === 0 ? { practicalFull: 25, practicalPass: 9, theoryFull: 75, theoryPass: 27 } : { practicalFull: 0, practicalPass: 0, theoryFull: 100, theoryPass: 35 };
  await setExamSubject(admin, { termId: termNamed('First term'), classId, subjectId: subject.id, ...practical });
  await setExamSubject(admin, { termId: termNamed('Second term'), classId, subjectId: subject.id, ...practical });
}
const papers = (await getTerm(admin, termNamed('First term'))).classes.find((row) => row.id === classId)?.papers ?? [];
const pupils = await rosterOn(sectionOf(1).id, examEnd);
for (const [index, paper] of papers.entries()) {
  await saveMarks(teacherActor, {
    examSubjectId: paper.id,
    sectionId: sectionOf(1).id,
    submit: true,
    entries: pupils.map((pupil) => ({
      studentId: pupil.id,
      theory: String(Math.min(paper.theoryFull, 38 + ((pupil.rollNumber * 7 + index * 5) % 37))),
      practical: paper.practicalFull > 0 ? String(12 + (pupil.rollNumber % 13)) : '',
    })),
  });
}
await publishResults(admin, termNamed('First term'), classId);

process.stdout.write(
  `Sample school ready. Every password is ${samplePassword}\nadmin@sample.invalid\naccountant@sample.invalid\nparent@sample.invalid\n${teacher.code} (teacher)\n`,
);
await db.$client.end();
