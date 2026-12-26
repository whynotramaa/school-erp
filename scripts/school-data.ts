import { randomUUID } from 'node:crypto';
import { mock } from 'node:test';
import { hashPassword } from 'better-auth/crypto';
import { Client } from 'pg';
import type { Role } from '../src/shared/access/actor';
import type { AdDate, BsMonth } from '../src/shared/calendar';
import { requireEnvironment } from './environment';

for (const name of ['DATABASE_URL', 'DATABASE_OWNER_URL']) {
  const { hostname } = new URL(requireEnvironment(name));
  if (!['127.0.0.1', 'localhost'].includes(hostname)) throw new Error('School data only goes into a database on this computer.');
}

const { eq, inArray, sql } = await import('drizzle-orm');
const { createUser } = await import('../src/features/accounts/service');
const { account, user } = await import('../src/features/accounts/tables');
const { correctAttendance } = await import('../src/features/attendance/service');
const { addSubject, addTerm, correctMark, publishResults, saveMarks, setExamSubject } = await import('../src/features/exams/service');
const { getTerm, listSubjects } = await import('../src/features/exams/queries');
const { examTerms } = await import('../src/features/exams/tables');
const { addCategory, listCategories, recordExpense, voidExpense } = await import('../src/features/expenses/service');
const { expenses } = await import('../src/features/expenses/tables');
const { addGuardian, decideSuggestion } = await import('../src/features/families/service');
const { listSuggestions } = await import('../src/features/families/queries');
const { guardianInvites, guardians } = await import('../src/features/families/tables');
const { addCharges, addFeeHead, approveFeeTable, importOpeningBalances, reversePayment, runInvoices, setRate } = await import(
  '../src/features/fees/service'
);
const { feeTable } = await import('../src/features/fees/queries');
const { ledgerEntries, payments } = await import('../src/features/fees/tables');
const { replaceEmailProvider } = await import('../src/features/notifications/provider');
const { deliverAll, sweepEmails } = await import('../src/features/notifications/service');
const { approveRun, createRun, getRun, giveAdvance, markPaid, setItem } = await import('../src/features/payroll/service');
const { addClass, addHoliday, addSection, addYear } = await import('../src/features/school/service');
const { addStaff, assignTeacher, issueCard, setStaffDay, updateStaff } = await import('../src/features/staff/service');
const { getStaff } = await import('../src/features/staff/queries');
const { admitStudent, recordLeaving } = await import('../src/features/students/service');
const { rosterOn } = await import('../src/features/students/queries');
const { students } = await import('../src/features/students/tables');
const { submitEntry } = await import('../src/features/sync/service');
const { addDays, bsMonth, bsMonthOf, bsYearOf, dateOf, datesBetween, fromBs, instantAt, monthEnd, shiftMonth, today, weekdayOf } =
  await import('../src/shared/calendar');
const { db } = await import('../src/shared/db');
const { required } = await import('../src/shared/errors');
const { paisa, rupees, smaller, zero } = await import('../src/shared/money');
const { hashToken, newToken } = await import('../src/shared/tokens');

if ((await db.$count(user)) > 0) throw new Error('This database already has accounts.');

const samplePassword = 'sample-school-1';
const passwordHash = await hashPassword(samplePassword);
const realNow = new Date();
const lastDay = dateOf(realNow);
const bsYear = bsYearOf(bsMonthOf(lastDay));
const bsDay = (month: number, day: number) => required(fromBs({ year: bsYear, month, day }));
const yearStart = bsDay(1, 1);

let seed = 2083;
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
};
const chance = (probability: number) => random() < probability;
const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));
const pick = <Item>(items: readonly Item[]): Item => required(items[Math.floor(random() * items.length)]);

const owner = new Client({ connectionString: requireEnvironment('DATABASE_OWNER_URL') });
await owner.connect();
const { rows: stamped } = await owner.query<{ table: string; column: string }>(
  `select c.table_name as "table", c.column_name as "column" from information_schema.columns c
   where c.table_schema = 'public' and c.column_default = 'now()'`,
);
const databaseNow = async () => required((await owner.query<{ now: string }>('select now()::text as now')).rows[0]).now;
let dayStartedAt = await databaseNow();

const setClock = (date: AdDate, time: string) => mock.timers.setTime(required(instantAt(date, time)).getTime());

async function closeDay(date: AdDate) {
  if (date === lastDay) return;
  await owner.query('begin');
  for (const { table, column } of stamped) {
    const name = `${owner.escapeIdentifier(table)}`;
    const field = `${owner.escapeIdentifier(column)}`;
    await owner.query(`update ${name} set ${field} = $1::timestamptz + (${field} - $2::timestamptz) where ${field} >= $2::timestamptz`, [
      instantAt(date, '10:30'),
      dayStartedAt,
    ]);
  }
  await owner.query('commit');
  dayStartedAt = await databaseNow();
}

replaceEmailProvider({
  send: async (_email, { key }) =>
    today() >= addDays(lastDay, -7) && chance(0.08)
      ? { kind: 'refused', message: 'The mailbox does not exist.' }
      : { kind: 'accepted', id: key },
  cancel: async () => 'cancelled',
  lookup: async () => 'sent',
});

const setupDay = addDays(yearStart, -4);
mock.timers.enable({ apis: ['Date'], now: required(instantAt(setupDay, '10:30')) });

const person = async <Name extends Role>(role: Name, name: string, email: string) => {
  const userId = await db.transaction((tx) => createUser(tx, { name, email, role, passwordHash, mustChangePassword: false }));
  return { role, userId };
};
const admin = await person('admin', 'Gita Adhikari', 'admin@sample.invalid');
const accountant = await person('accountant', 'Hari Narayan Yadav', 'accountant@sample.invalid');

const year = await addYear(admin, bsYear);
for (const name of ['Picnic', 'Books and uniform']) await addFeeHead(admin, name);
const { heads } = await feeTable(admin);
const headOf = (name: string) => required(heads.find((head) => head.kind === name || head.name === name)).id;
const firstMonth = bsMonth(bsYear * 100 + 1);

const classPlan = [
  { name: 'Nursery', tuition: 700, sections: ['A'] },
  { name: 'LKG', tuition: 750, sections: ['A'] },
  { name: 'UKG', tuition: 800, sections: ['A'] },
  { name: 'Class 1', tuition: 900, sections: ['A', 'B'] },
  { name: 'Class 2', tuition: 1000, sections: ['A', 'B'] },
  { name: 'Class 3', tuition: 1100, sections: ['A'] },
  { name: 'Class 4', tuition: 1200, sections: ['A'] },
  { name: 'Class 5', tuition: 1300, sections: ['A'] },
  { name: 'Class 6', tuition: 1450, sections: ['A'] },
  { name: 'Class 7', tuition: 1600, sections: ['A'] },
  { name: 'Class 8', tuition: 1750, sections: ['A'] },
];
type Section = { id: string; classId: string; grade: number };
const sections: Section[] = [];
const classIds: string[] = [];
for (const [grade, plan] of classPlan.entries()) {
  const { id: classId } = await addClass(admin, { name: plan.name, position: grade + 1 });
  classIds.push(classId);
  for (const name of plan.sections) {
    const { id } = await addSection(admin, { yearId: year.id, classId, name });
    sections.push({ id, classId, grade });
  }
  await setRate(admin, { feeHeadId: headOf('tuition'), classId, amount: rupees(plan.tuition), effectiveFrom: firstMonth });
}
for (const [kind, amount] of [['transport', 500], ['admission', 1500], ['exam', 300]] as const) {
  await setRate(admin, { feeHeadId: headOf(kind), classId: null, amount: rupees(amount), effectiveFrom: firstMonth });
}
await approveFeeTable(admin);

const holidays: [number, number, string, number?][] = [
  [1, 1, 'New Year'],
  [1, 18, 'Labour Day and Buddha Jayanti'],
  [2, 15, 'Republic Day'],
  [2, 25, 'Summer break', 15],
  [5, 12, 'Janai Purnima'],
  [5, 19, 'Krishna Janmashtami'],
  [5, 29, 'Teej'],
  [6, 3, 'Constitution Day'],
  [6, 25, 'Ghatasthapana'],
  [6, 31, 'Dashain break', 11],
  [7, 22, 'Tihar break', 5],
  [7, 29, 'Chhath'],
  [8, 28, 'Vivah Panchami'],
  [9, 27, 'Prithvi Jayanti'],
  [10, 1, 'Maghe Sankranti'],
  [10, 28, 'Saraswati Puja'],
  [11, 22, 'Maha Shivaratri'],
  [12, 9, 'Holi'],
];
const closedDates = new Set<AdDate>();
for (const [month, day, name, length = 1] of holidays) {
  const first = bsDay(month, day);
  for (const date of datesBetween(first, addDays(first, length - 1))) {
    if (weekdayOf(date) === 6 || closedDates.has(date)) continue;
    await addHoliday(admin, { date, name });
    closedDates.add(date);
  }
}
const isOpen = (date: AdDate) => weekdayOf(date) !== 6 && !closedDates.has(date);
const nextOpen = (date: AdDate): AdDate => (isOpen(date) ? date : nextOpen(addDays(date, 1)));

const subjectNames = ['English', 'Nepali', 'Mathematics', 'Science', 'Social Studies', 'Computer', 'Moral Education'];
const earlySubjects = subjectNames.slice(0, 3);
const withPractical = ['Science', 'Computer'];
for (const name of subjectNames) await addSubject(admin, name);
const subjects = await listSubjects();
const subjectId = (name: string) => required(subjects.find((subject) => subject.name === name)).id;
const subjectsOf = (grade: number) => (grade < 3 ? earlySubjects : subjectNames);

const hire = async (name: string, position: string, salary: number, teacherAccount: boolean, startedOn: AdDate) => {
  const { id } = await addStaff(admin, {
    name,
    position,
    phone: `9811${String(between(0, 999)).padStart(6, '0')}`,
    monthlySalary: rupees(salary),
    startedOn,
    teacherAccount,
  });
  await issueCard(admin, id);
  return getStaff(admin, id);
};
const teacherNames = [
  'Mina Jha', 'Sarita Mahato', 'Kabita Thapa', 'Rina Kumari Sah', 'Punam Yadav', 'Suresh Prasad Mandal', 'Bimala Karki', 'Dinesh Thakur',
  'Anil Kumar Mishra', 'Rajesh Karn', 'Nirmala Shrestha', 'Binod Chaudhary', 'Santosh Adhikari', 'Pramila Das', 'Upendra Sah', 'Deepak Khadka',
];
const teachers: Awaited<ReturnType<typeof hire>>[] = [];
for (const [index, name] of teacherNames.entries()) {
  const hiredOn = addDays(yearStart, -365 * between(0, 7));
  teachers.push(await hire(name, index === 12 ? 'Vice principal' : 'Teacher', index === 12 ? 21000 : 12000 + between(0, 10) * 500, true, hiredOn));
}
const teacherUsers = teachers.map((teacher) => required(teacher.userId));
await db.update(account).set({ password: passwordHash }).where(inArray(account.userId, teacherUsers));
await db.update(user).set({ mustChangePassword: false }).where(inArray(user.id, teacherUsers));
const otherStaff = [
  await hire('Hari Narayan Yadav', 'Accountant', 16000, false, addDays(yearStart, -1500)),
  await hire('Ganesh Paswan', 'Bus driver', 13000, false, addDays(yearStart, -900)),
  await hire('Sita Devi Ram', 'Cleaner', 9500, false, addDays(yearStart, -1200)),
  await hire('Mahesh Sada', 'Guard', 10000, false, addDays(yearStart, -400)),
];
const helper = await hire('Bishnu Maya Tamang', 'Office helper', 10000, false, addDays(yearStart, -700));
const helperLeavesOn = nextOpen(bsDay(5, 20));
let employed = [...teachers, ...otherStaff, helper];
const actorOf = (teacher: (typeof teachers)[number]) => ({ role: 'teacher' as const, userId: required(teacher.userId), staffId: teacher.id });

const classTeacher = new Map<string, (typeof teachers)[number]>();
const subjectTeacher = new Map<string, (typeof teachers)[number]>();
for (const [index, section] of sections.entries()) {
  const lead = required(teachers[index]);
  classTeacher.set(section.id, lead);
  await assignTeacher(admin, { staffId: lead.id, sectionId: section.id, subjectId: null });
  for (const [position, name] of subjectsOf(section.grade).entries()) {
    const specialists = teachers.filter((_teacher, at) => at >= 3 && at % subjectNames.length === position);
    const teacher = section.grade < 3 ? lead : required(specialists[index % specialists.length]);
    subjectTeacher.set(`${section.id}/${name}`, teacher);
    await assignTeacher(admin, { staffId: teacher.id, sectionId: section.id, subjectId: subjectId(name) });
  }
}
process.stdout.write('Classes, holidays, staff and teaching assignments are in.\n');

const surnames = ['Yadav', 'Sah', 'Jha', 'Mahato', 'Mandal', 'Thakur', 'Karn', 'Mishra', 'Paswan', 'Das', 'Chaudhary', 'Shrestha', 'Thapa', 'Adhikari', 'Karki', 'Tamang', 'Khadka', 'Gupta'];
const boys = ['Aarav', 'Aayush', 'Abhishek', 'Aditya', 'Amit', 'Anish', 'Bibek', 'Bikash', 'Dipesh', 'Eshan', 'Gaurav', 'Himal', 'Kiran', 'Krishna', 'Manish', 'Nabin', 'Nitesh', 'Prabin', 'Prince', 'Rabin', 'Rahul', 'Rohan', 'Sagar', 'Samir', 'Saurav', 'Shivam', 'Sujan', 'Sunil', 'Suraj', 'Vivek'];
const girls = ['Aarohi', 'Anjali', 'Anita', 'Asmita', 'Binita', 'Deepa', 'Elina', 'Isha', 'Jyoti', 'Kajal', 'Khushi', 'Laxmi', 'Manisha', 'Muskan', 'Neha', 'Nisha', 'Pooja', 'Priya', 'Puja', 'Radhika', 'Rekha', 'Riya', 'Sakshi', 'Sanjana', 'Saraswati', 'Shreya', 'Simran', 'Sneha', 'Sushma', 'Usha'];
const fathers = ['Ram', 'Shyam', 'Mohan', 'Rajendra', 'Birendra', 'Upendra', 'Dilip', 'Ashok', 'Vijay', 'Sanjay', 'Raju', 'Manoj', 'Pramod', 'Arjun', 'Bhola', 'Jitendra', 'Lalit', 'Narayan', 'Shankar', 'Umesh'];
const mothers = ['Sita', 'Gita', 'Sunita', 'Anju', 'Mamata', 'Ranju', 'Kiran', 'Urmila', 'Bina', 'Rita', 'Parvati', 'Meena', 'Sangita', 'Babita', 'Kalpana', 'Indu', 'Shanti', 'Pushpa', 'Radha', 'Tara'];
const places = ['Hanspur-1', 'Hanspur-2, Baghchauda', 'Hanspur-3', 'Hanspur-4', 'Hanspur-5', 'Sabaila-4', 'Janakpur-9', 'Bateshwar-2'];

type Family = { surname: string; father: string; mother: string; phone: string; address: string; fatherEmail: string; motherEmail: string; rides: boolean };
type Child = { family: Family; name: string; birthDate: AdDate | null; section: Section; admittedOn: AdDate; isNew: boolean };
const usedParents = new Set<string>();
const usedNames = new Set<string>();
let familyCount = 0;

function newFamily(): Family {
  const surname = pick(surnames);
  const first = pick(fathers);
  const father = `${first} ${chance(0.4) ? 'Prasad ' : ''}${surname}`;
  const motherFirst = pick(mothers);
  const mother = `${motherFirst} ${chance(0.5) ? 'Devi ' : ''}${surname}`;
  if (usedParents.has(`${father}|${mother}`)) return newFamily();
  usedParents.add(`${father}|${mother}`);
  familyCount += 1;
  const mail = (name: string) => `${name}.${surname}${familyCount}@sample.invalid`.toLowerCase();
  return {
    surname,
    father,
    mother,
    phone: `9800${String(familyCount).padStart(6, '0')}`,
    address: `${pick(places)}, Dhanusha`,
    fatherEmail: chance(0.72) ? mail(first) : '',
    motherEmail: chance(0.45) ? mail(motherFirst) : '',
    rides: chance(0.35),
  };
}

function childName(surname: string): string {
  const name = `${pick(chance(0.5) ? boys : girls)} ${surname}`;
  if (usedNames.has(name)) {
    const longer = name.replace(' ', ` ${pick(['Kumar', 'Raj', 'Kumari', 'Maya'])} `);
    usedNames.add(longer);
    return longer;
  }
  usedNames.add(name);
  return name;
}

const load = new Map<string, number>();
const sectionFor = (grade: number) => {
  const section = required(sections.filter((row) => row.grade === grade).toSorted((a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0))[0]);
  load.set(section.id, (load.get(section.id) ?? 0) + 1);
  return section;
};
const birthDateFor = (grade: number) => addDays(yearStart, -Math.round(365.25 * (3.4 + grade)) - between(0, 330));
const child = (family: Family, grade: number, name = childName(family.surname), birthDate: AdDate | null = birthDateFor(grade)): Child => {
  const yearsHere = Math.min(between(0, grade), 6);
  return { family, name, birthDate, section: sectionFor(grade), isNew: yearsHere === 0, admittedOn: addDays(yearStart, -365 * yearsHere) };
};

const sharma: Family = {
  surname: 'Sharma',
  father: 'Ramesh Sharma',
  mother: 'Sunita Sharma',
  phone: '9800999001',
  address: 'Hanspur-2, Baghchauda, Dhanusha',
  fatherEmail: 'parent@sample.invalid',
  motherEmail: 'mother@sample.invalid',
  rides: true,
};
const children: Child[] = [child(sharma, 7, 'Anita Sharma'), child(sharma, 4, 'Bikash Sharma'), child(sharma, 3, 'Chandani Sharma')];
const existing: { family: Family; grades: number[] }[] = [];
const capacity = (grade: number) => sections.filter((section) => section.grade === grade).length * 27;
const gradeLoad = (grade: number) => sections.filter((section) => section.grade === grade).reduce((total, row) => total + (load.get(row.id) ?? 0), 0);
for (let index = 0; index < 205; index += 1) {
  const family = newFamily();
  const roll = random();
  const size = roll < 0.56 ? 1 : roll < 0.84 ? 2 : roll < 0.96 ? 3 : 4;
  const open = classPlan.map((_plan, grade) => grade).filter((grade) => gradeLoad(grade) < capacity(grade));
  const grades = open.map((grade) => ({ grade, order: random() })).toSorted((a, b) => a.order - b.order).slice(0, size).map((row) => row.grade);
  const first = grades[0];
  if (first === undefined) break;
  if (size === 2 && chance(0.08)) {
    const birthDate = birthDateFor(first);
    children.push(child(family, first, undefined, birthDate), child(family, first, undefined, birthDate));
  } else {
    for (const grade of grades) children.push(child(family, grade, undefined, size < 3 && chance(0.02) ? null : undefined));
  }
  existing.push({ family, grades });
}
const twinName = required(existing.find((row) => row.grades.length === 1)).family;
children.push(child({ ...newFamily(), surname: twinName.surname, father: twinName.father, mother: twinName.mother }, 5, `Rohit ${twinName.surname}`));

const rolls = new Map<string, number>();
const admit = async ({ family, name, birthDate, section, admittedOn, isNew }: Child) => {
  const rollNumber = (rolls.get(section.id) ?? 0) + 1;
  rolls.set(section.id, rollNumber);
  return admitStudent(admin, {
    name,
    fatherName: family.father,
    motherName: family.mother,
    phone: family.phone,
    address: family.address,
    birthDate,
    admittedOn,
    sectionId: section.id,
    rollNumber,
    usesTransport: family.rides,
    chargeAdmission: isNew,
    fatherEmail: family.fatherEmail,
    motherEmail: family.motherEmail,
  });
};
const studentIds: string[] = [];
for (const entry of children.toSorted((a, b) => a.section.grade - b.section.grade || a.name.localeCompare(b.name))) studentIds.push(await admit(entry));
for (const { id, student } of await listSuggestions(admin)) {
  await decideSuggestion(admin, id, student.fatherName === twinName.father && student.motherName === twinName.mother ? 'rejected' : 'confirmed');
}

const everyFamily = await db.selectDistinctOn([students.familyId], { familyId: students.familyId, phone: students.phone, surname: students.fatherName }).from(students);
for (const { familyId, surname } of everyFamily) {
  if (!chance(0.12)) continue;
  const last = required(surname.split(' ').at(-1));
  const first = pick(fathers);
  await addGuardian(admin, {
    familyId,
    name: `${first} ${last} (${pick(['uncle', 'grandfather'])})`,
    email: `${first}.${last}.g${between(1000, 9999)}@sample.invalid`.toLowerCase(),
    phone: `9801${String(between(0, 999)).padStart(6, '0')}`,
  });
}
const signedUp = new Set<string>();
for (const guardian of await db.select().from(guardians)) {
  const always = ['parent@sample.invalid', 'mother@sample.invalid'].includes(guardian.email);
  if (signedUp.has(guardian.email) || !(always || chance(0.6))) continue;
  const accepted = always || chance(0.75);
  await db.insert(guardianInvites).values({
    guardianId: guardian.id,
    tokenHash: hashToken(newToken()),
    expiresAt: addDaysToNow(7),
    acceptedAt: accepted ? new Date() : null,
    createdBy: admin.userId,
  });
  if (!accepted) continue;
  signedUp.add(guardian.email);
  const { userId } = await person('parent', guardian.name, guardian.email);
  await db.update(guardians).set({ userId }).where(eq(guardians.id, guardian.id));
}
function addDaysToNow(days: number) {
  return new Date(Date.now() + days * 86_400_000);
}

const termPlan: { name: string; from: [number, number]; to: [number, number] }[] = [
  { name: 'First term', from: [3, 18], to: [3, 28] },
  { name: 'Second term', from: [6, 6], to: [6, 16] },
  { name: 'Third term', from: [9, 6], to: [9, 16] },
  { name: 'Final examination', from: [12, 10], to: [12, 22] },
];
for (const { name, from, to } of termPlan) {
  await addTerm(admin, { yearId: year.id, name, startsOn: bsDay(...from), endsOn: bsDay(...to) });
}
const terms = await db.select().from(examTerms);
const termId = (name: string) => required(terms.find((term) => term.name === name)).id;
for (const { name: term } of termPlan) {
  for (const [grade, classId] of classIds.entries()) {
    for (const subject of subjectsOf(grade)) {
      const full = withPractical.includes(subject)
        ? { theoryFull: 75, theoryPass: 27, practicalFull: 25, practicalPass: 9 }
        : { theoryFull: 100, theoryPass: 35, practicalFull: 0, practicalPass: 0 };
      await setExamSubject(admin, { termId: termId(term), classId, subjectId: subjectId(subject), ...full });
    }
  }
}
for (const name of ['Electricity', 'Stationery', 'Repairs', 'Bus fuel', 'Events', 'Internet and phone', 'Cleaning']) await addCategory(admin, name);
const categories = await listCategories();
await closeDay(setupDay);
process.stdout.write(`${studentIds.length} students with siblings, guardians and exam papers are in.\n`);

const ability = new Map<string, number>();
const abilityOf = (studentId: string) => {
  const known = ability.get(studentId) ?? 38 + random() * 52;
  ability.set(studentId, known);
  return known;
};
const scoreFor = (studentId: string, full: number) =>
  chance(0.008) ? 'AB' : String(Math.max(Math.round(full * 0.22), Math.min(full, Math.round((full * (abilityOf(studentId) + between(-12, 12))) / 100))));

async function enterMarks(term: string, progress: 'all' | 'started') {
  const { classes } = await getTerm(admin, termId(term));
  for (const section of sections) {
    const roster = await rosterOn(section.id, today());
    const papers = required(classes.find((row) => row.id === section.classId)).papers;
    for (const [index, name] of subjectsOf(section.grade).entries()) {
      const paper = required(papers.find((row) => row.subjectId === subjectId(name)));
      if (progress === 'started' && index > 1) continue;
      const submit = progress === 'all' || index === 0;
      await saveMarks(actorOf(required(subjectTeacher.get(`${section.id}/${name}`))), {
        examSubjectId: paper.id,
        sectionId: section.id,
        submit,
        entries: roster.map((pupil, at) => ({
          studentId: pupil.id,
          theory: submit || at % 3 !== 0 ? scoreFor(pupil.id, paper.theoryFull) : '',
          practical: paper.practicalFull > 0 && (submit || at % 3 !== 0) ? scoreFor(pupil.id, paper.practicalFull) : '',
        })),
      });
    }
  }
}

const frail = new Map<string, number>();
const sickUntil = new Map<string, AdDate>();
const isAbsent = (studentId: string, date: AdDate) => {
  const rate = frail.get(studentId) ?? (chance(0.08) ? 0.13 : 0.015 + random() * 0.035);
  frail.set(studentId, rate);
  if ((sickUntil.get(studentId) ?? '') >= date) return true;
  if (!chance(rate)) return false;
  if (chance(0.25)) sickUntil.set(studentId, addDays(date, between(1, 4)));
  return true;
};

async function takeAttendance(section: Section, date: AdDate, roster: Awaited<ReturnType<typeof rosterOn>>) {
  const teacher = actorOf(required(classTeacher.get(section.id)));
  const marks = roster.map((pupil) => ({ studentId: pupil.id, status: isAbsent(pupil.id, date) ? ('absent' as const) : ('present' as const) }));
  const { result, emailIds } = await submitEntry(teacher, {
    v: 1,
    id: randomUUID(),
    userId: teacher.userId,
    recordedAt: required(instantAt(date, `10:${between(10, 25)}`)),
    kind: 'attendance',
    payload: { sectionId: section.id, date, marks },
  });
  if (result.outcome !== 'applied') throw new Error(`Attendance on ${date}: ${result.message}`);
  await deliverAll(emailIds);
  return { sessionId: required(result.reference), absent: marks.filter((mark) => mark.status === 'absent') };
}

type Habit = 'prompt' | 'slow' | 'partial' | 'rare';
const habits = new Map<string, Habit>();
const habitOf = (familyId: string): Habit => {
  const roll = random();
  const known = habits.get(familyId) ?? (roll < 0.62 ? 'prompt' : roll < 0.8 ? 'slow' : roll < 0.95 ? 'partial' : 'rare');
  habits.set(familyId, known);
  return known;
};
type Planned = { familyId: string; studentIds: string[]; amount: number };
const plannedPayments = new Map<AdDate, Planned[]>();

async function planPayments(month: BsMonth, from: AdDate) {
  const days = datesBetween(from, monthEnd(month)).filter(isOpen);
  const balances = await db
    .select({ familyId: students.familyId, studentId: students.id, due: sql<number>`sum(${ledgerEntries.amount})::float8` })
    .from(ledgerEntries)
    .innerJoin(students, eq(students.id, ledgerEntries.studentId))
    .groupBy(students.familyId, students.id);
  for (const [familyId, rows] of [...Map.groupBy(balances, (row) => row.familyId)].toSorted(([a], [b]) => a.localeCompare(b))) {
    const due = rows.reduce((total, row) => total + row.due, 0);
    const habit = habitOf(familyId);
    if (due <= 0 || (habit === 'prompt' && chance(0.04)) || (habit === 'slow' && chance(0.5)) || (habit === 'rare' && chance(0.85))) continue;
    const share = habit === 'partial' ? 0.4 + random() * 0.4 : 1;
    const extra = habit === 'prompt' && chance(0.02) ? 200_000 : 0;
    const amount = share === 1 ? due + extra : Math.max(20_000, Math.round((due * share) / 10_000) * 10_000);
    const date = days[Math.min(days.length - 1, Math.floor(random() * random() * days.length))];
    if (!date) continue;
    plannedPayments.set(date, [...(plannedPayments.get(date) ?? []), { familyId, studentIds: rows.map((row) => row.studentId), amount }]);
  }
}

async function collect(date: AdDate, { familyId, studentIds: paidFor, amount }: Planned) {
  const mode = pick(['cash', 'cash', 'cash', 'cash', 'esewa', 'esewa', 'khalti', 'nmb_qr'] as const);
  const { result } = await submitEntry(accountant, {
    v: 1,
    id: randomUUID(),
    userId: accountant.userId,
    recordedAt: required(instantAt(date, `${between(11, 15)}:${between(10, 59)}`)),
    kind: 'payment',
    payload: { familyId, studentIds: paidFor, amount, mode, reference: mode === 'cash' ? '' : `SAMPLE${between(100000, 999999)}`, splits: null },
  });
  if (result.outcome !== 'applied') throw new Error(`Payment on ${date}: ${result.message}`);
}

async function spend(date: AdDate, name: string, amount: number, note: string) {
  const categoryId = required(categories.find((row) => row.name === name)).id;
  const mode = amount > 5000 ? 'nmb_qr' : 'cash';
  await recordExpense(accountant, { date, categoryId, amount: rupees(amount), mode, note, photo: '' });
}
const smallSpending = [
  { name: 'Stationery', low: 300, high: 2200, notes: ['Chalk and markers', 'Exercise books', 'Printer paper', 'Attendance registers'] },
  { name: 'Repairs', low: 400, high: 3500, notes: ['Bench repair', 'Tap in the wash room', 'Ceiling fan', 'Door lock'] },
  { name: 'Bus fuel', low: 2500, high: 4000, notes: ['Diesel for the school bus'] },
  { name: 'Cleaning', low: 200, high: 900, notes: ['Soap and phenyl', 'Brooms and buckets'] },
];

const advances = [
  { month: 3, teacher: 4, amount: 6000, note: 'Medical expense' },
  { month: 5, teacher: 9, amount: 8000, note: 'House repair' },
  { month: 6, teacher: 1, amount: 5000, note: 'Dashain advance' },
  { month: 6, teacher: 11, amount: 5000, note: 'Dashain advance' },
  { month: 9, teacher: 7, amount: 4000, note: 'Travel' },
];

async function runPayroll(month: BsMonth, paidOn: AdDate) {
  const runId = await createRun(admin, month);
  for (const item of (await getRun(admin, runId)).items) {
    if (item.advanceOwed === 0) continue;
    await setItem(admin, { runId, staffId: item.staffId, advanceRecovery: smaller(item.advanceOwed, rupees(2000)), otherDeduction: zero, otherNote: '' });
  }
  await approveRun(admin, runId);
  await markPaid(admin, runId, paidOn);
}

async function startMonth(month: BsMonth, date: AdDate) {
  const number = month % 100;
  if (number === 1) {
    const codes = await db.select({ code: students.code, grade: students.admittedOn }).from(students).orderBy(students.code);
    const old = codes.filter((row) => row.grade < yearStart);
    await importOpeningBalances(admin, {
      rows: old.filter((_row, index) => index % 17 === 0).map((row, index) => ({
        code: row.code,
        dues: index % 4 === 3 ? zero : rupees(500 * between(1, 6)),
        advance: index % 4 === 3 ? rupees(1000) : zero,
      })),
    });
    for (const [grade, classId] of classIds.entries()) {
      await addCharges(accountant, { target: 'class', studentId: null, classId, feeHeadId: headOf('Books and uniform'), amount: rupees(900 + grade * 100), month, description: 'Books and uniform' });
    }
  }
  const term = termPlan.find((row) => row.from[0] === number);
  for (const [grade, classId] of classIds.entries()) {
    if (term) await addCharges(accountant, { target: 'class', studentId: null, classId, feeHeadId: headOf('exam'), amount: rupees(300), month, description: `${term.name} exam fee` });
    if (number === 8 && grade >= 6) await addCharges(accountant, { target: 'class', studentId: null, classId, feeHeadId: headOf('Picnic'), amount: rupees(400), month, description: 'Class picnic' });
  }
  const { failed } = await runInvoices(accountant, month);
  if (failed > 0) throw new Error(`${failed} families were not invoiced for ${month}.`);
  await planPayments(month, date);
  if (number > 1) await runPayroll(shiftMonth(month, -1), date);
  await spend(date, 'Electricity', between(2400, 4800), 'Electricity bill');
  await spend(date, 'Internet and phone', 1450, 'Internet for the office');
}

const openDays = datesBetween(yearStart, lastDay).filter((date) => isOpen(date) && required(instantAt(date, '16:30')) <= realNow);
const finalDay = openDays.at(-1);
const lateDay = openDays.at(-4);
const joiners = [bsDay(2, 6), bsDay(3, 5), bsDay(4, 12), bsDay(5, 8), bsDay(7, 6), bsDay(8, 5)].map(nextOpen);
const leavers = [bsDay(4, 20), bsDay(5, 24), bsDay(7, 12), bsDay(8, 18)].map(nextOpen);
const newSiblings = [openDays.at(-6), openDays.at(-3)];
const publishDays = new Map(termPlan.map((term) => [nextOpen(addDays(bsDay(...term.to), 6)), term.name]));
let openMonth = 0;
const lateSection = required(sections[5]);

for (const [index, date] of openDays.entries()) {
  setClock(date, '10:05');
  const month = bsMonthOf(date);
  if (joiners.includes(date)) await admit({ ...child(newFamily(), between(0, 7)), admittedOn: date, isNew: true });
  if (newSiblings.includes(date)) {
    const match = required(existing.filter((row) => row.grades.length === 1)[newSiblings.indexOf(date) + 4]);
    await admit({ ...child(match.family, newSiblings.indexOf(date)), admittedOn: date, isNew: true });
  }
  if (month !== openMonth) {
    openMonth = month;
    await startMonth(month, date);
  }
  if (date === helperLeavesOn) {
    await updateStaff(admin, { staffId: helper.id, name: helper.name, position: helper.position, phone: helper.phone, monthlySalary: helper.monthlySalary, startedOn: helper.startedOn, endedOn: date });
  }

  setClock(date, '10:30');
  const onTime = sections.filter((section) => date !== lateDay || section !== lateSection);
  const rosters = await Promise.all(onTime.map((section) => rosterOn(section.id, date)));
  const sessions = await Promise.all(onTime.map((section, at) => takeAttendance(section, date, required(rosters[at]))));
  if (lateDay && index > 0 && openDays[index - 1] === lateDay) await takeAttendance(lateSection, lateDay, await rosterOn(lateSection.id, lateDay));
  const mistaken = index % 9 === 4 ? sessions.find((row) => row.absent.length > 0) : undefined;
  if (mistaken) {
    setClock(date, '10:55');
    const { studentId } = required(mistaken.absent[0]);
    await deliverAll(await correctAttendance(admin, { sessionId: mistaken.sessionId, studentId, status: 'present', reason: 'Arrived late', sendLate: false }));
  }

  const recorded = employed.filter((member) => date !== finalDay || member !== otherStaff[2]).map((member) => {
    const roll = random();
    const dayPart = roll < 0.015 ? 'absent' : roll < 0.025 ? 'half' : 'full';
    const minute = String(between(20, 58));
    return setStaffDay(admin, {
      staffId: member.id,
      date,
      dayPart,
      payDecision: dayPart === 'full' || chance(0.6) ? 'paid' : 'unpaid',
      arrivedAt: dayPart === 'absent' ? '' : `09:${minute}`,
      departedAt: dayPart === 'absent' ? '' : dayPart === 'half' ? '13:00' : `16:${String(between(5, 30)).padStart(2, '0')}`,
      note: dayPart === 'absent' ? pick(['Sick leave', 'Family function', 'Called in the morning']) : '',
    });
  });
  await Promise.all(recorded);
  if (date === helperLeavesOn) employed = employed.filter((member) => member !== helper);
  for (const advance of advances.filter((row) => row.month === month % 100)) {
    if (nextOpen(bsDay(advance.month, 10)) !== date) continue;
    await giveAdvance(admin, { staffId: required(teachers[advance.teacher]).id, amount: rupees(advance.amount), paidOn: date, mode: 'cash', note: advance.note });
  }

  setClock(date, '16:00');
  for (const planned of plannedPayments.get(date) ?? []) await collect(date, planned);
  if (chance(0.4)) {
    const { name, low, high, notes } = pick(smallSpending);
    await spend(date, name, between(low / 50, high / 50) * 50, pick(notes));
  }
  if (nextOpen(bsDay(8, 20)) === date) await spend(date, 'Events', 14500, 'Bus and food for the class picnic');
  if (index === 60) {
    await spend(date, 'Stationery', 1800, 'Exercise books');
    const [twice] = await db.select().from(expenses).orderBy(sql`${expenses.createdAt} desc`).limit(1);
    await voidExpense(admin, required(twice).id, 'Entered twice');
    const [wrong] = await db.select().from(payments).where(eq(payments.mode, 'cash')).orderBy(sql`${payments.postedAt} desc`).limit(1);
    await reversePayment(admin, required(wrong).id, 'Entered for the wrong family');
  }
  if (leavers.includes(date)) {
    const roster = await rosterOn(required(sections[between(3, 12)]).id, date);
    const siblings = await db.select({ familyId: students.familyId, id: students.id }).from(students);
    const alone = roster.filter((pupil) => siblings.filter((row) => row.familyId === pupil.familyId).length === 1);
    await recordLeaving(admin, { studentId: pick(alone).id, leftOn: date, reason: pick(['Family moved to Kathmandu', 'Joined a school nearer home']) });
  }

  const results = publishDays.get(date);
  if (results) {
    await enterMarks(results, 'all');
    for (const classId of classIds) await publishResults(admin, termId(results), classId);
    const [first] = required((await getTerm(admin, termId(results))).classes.find((row) => row.id === classIds[4])).papers;
    const pupil = required((await rosterOn(required(sections.find((row) => row.classId === classIds[4])).id, date))[2]);
    await correctMark(admin, { examSubjectId: required(first).id, studentId: pupil.id, component: 'theory', value: '71', reason: 'One answer was not counted' });
  }

  setClock(date, '16:25');
  for (let pass = 0; pass < 3; pass += 1) await sweepEmails();

  if (date === finalDay) {
    const running = termPlan.find((term) => bsDay(...term.from) <= date && nextOpen(addDays(bsDay(...term.to), 6)) > date);
    if (running) await enterMarks(running.name, 'started');
    const second = required(sections[3]);
    const other = actorOf(required(subjectTeacher.get(`${second.id}/Nepali`)));
    const roster = await rosterOn(second.id, date);
    await submitEntry(other, {
      v: 1,
      id: randomUUID(),
      userId: other.userId,
      recordedAt: required(instantAt(date, '10:20')),
      kind: 'attendance',
      payload: { sectionId: second.id, date, marks: roster.map((pupil, at) => ({ studentId: pupil.id, status: at === 1 ? 'absent' : 'present' })) },
    });
  }
  await closeDay(date);
  if (index % 25 === 24) process.stdout.write(`${index + 1} of ${openDays.length} school days done.\n`);
}

mock.timers.setTime(realNow.getTime());
if (finalDay) await createRun(admin, bsMonthOf(finalDay));
const [balance] = await db.select({ due: sql<number>`coalesce(sum(${ledgerEntries.amount}), 0)::float8` }).from(ledgerEntries);
process.stdout.write(
  `School ready to ${lastDay}: ${await db.$count(students)} students, ${await db.$count(guardians)} guardians, ${await db.$count(payments)} payments, ₹${paisa(required(balance).due) / 100} net dues.\n` +
    `Every password is ${samplePassword}\nadmin@sample.invalid\naccountant@sample.invalid\nparent@sample.invalid\nTCH-001 to TCH-${String(teachers.length).padStart(3, '0')} (teachers)\n`,
);
await owner.end();
await db.$client.end();
