import { and, eq, gte, inArray, isNull, lte, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { suggestFamily } from '@/features/families/service';
import { families, guardians } from '@/features/families/tables';
import { normaliseName, parentKeyOf } from '@/features/families/rules';
import { chargeAdmission } from '@/features/fees/charges';
import { sectionLabel, yearOn } from '@/features/school/queries';
import { academicYears, classes, sections } from '@/features/school/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { audit } from '@/shared/audit';
import { today, type AdDate } from '@/shared/calendar';
import { db, type Executor, type Tx } from '@/shared/db';
import { asDomainError } from '@/shared/db/errors';
import { DomainError, required } from '@/shared/errors';
import { nextStudentCode } from '@/shared/numbering';
import { importRowInput, type admitInput, type enrollmentInput, type leaveInput, type promoteInput, type updateProfileInput } from './input';
import { enrollments, students } from './tables';

type AdmitInput = z.output<typeof admitInput>;

const later = (first: AdDate, second: AdDate): AdDate => (first > second ? first : second);

async function sectionYear(executor: Executor, sectionId: string) {
  const [row] = await executor
    .select({ yearId: academicYears.id, startsOn: academicYears.startsOn, endsOn: academicYears.endsOn, bsYear: academicYears.bsYear, classId: sections.classId })
    .from(sections)
    .innerJoin(academicYears, eq(academicYears.id, sections.yearId))
    .where(eq(sections.id, sectionId));
  return required(row);
}

async function admit(tx: Tx, actor: Actor, input: AdmitInput): Promise<string> {
  const year = await sectionYear(tx, input.sectionId);
  if (input.admittedOn > year.endsOn) throw new DomainError('The admission date is after this school year.', 'admittedOn');
  if (input.birthDate && input.birthDate >= input.admittedOn) {
    throw new DomainError('The birth date must be before admission.', 'birthDate');
  }
  const [family] = await tx.insert(families).values({ name: input.fatherName }).returning();
  const familyId = required(family).id;
  const parentKey = parentKeyOf(input.fatherName, input.motherName);
  const [student] = await tx
    .insert(students)
    .values({
      code: await nextStudentCode(tx),
      familyId,
      parentKey,
      name: input.name,
      fatherName: input.fatherName,
      motherName: input.motherName,
      phone: input.phone,
      address: input.address,
      birthDate: input.birthDate,
      admittedOn: input.admittedOn,
    })
    .returning();
  const saved = required(student);
  await tx.insert(enrollments).values({
    studentId: saved.id,
    yearId: year.yearId,
    sectionId: input.sectionId,
    rollNumber: input.rollNumber,
    startedOn: later(input.admittedOn, year.startsOn),
    usesTransport: input.usesTransport,
  });
  const parents = [
    { name: input.fatherName, email: input.fatherEmail },
    { name: input.motherName, email: input.motherEmail },
  ].filter((parent) => parent.email !== '');
  if (parents.length > 0) {
    await tx
      .insert(guardians)
      .values(parents.map((parent) => ({ ...parent, familyId, phone: input.phone })))
      .onConflictDoNothing();
  }
  await suggestFamily(tx, { id: saved.id, familyId, parentKey });
  if (input.chargeAdmission) {
    await chargeAdmission(tx, actor, { studentId: saved.id, classId: year.classId, admittedOn: input.admittedOn });
  }
  await audit(tx, actor, { action: 'student.admitted', entity: 'student', entityId: saved.id, after: saved });
  return saved.id;
}

export async function admitStudent(actor: Actor, input: AdmitInput): Promise<string> {
  requirePermission(actor, 'students.manage');
  return db.transaction((tx) => admit(tx, actor, input));
}

export async function updateProfile(actor: Actor, { studentId, ...profile }: z.output<typeof updateProfileInput>) {
  requirePermission(actor, 'students.manage');
  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(students).where(eq(students.id, studentId)).for('no key update');
    required(before);
    await tx
      .update(students)
      .set({ ...profile, parentKey: parentKeyOf(profile.fatherName, profile.motherName) })
      .where(eq(students.id, studentId));
    await audit(tx, actor, { action: 'student.changed', entity: 'student', entityId: studentId, before, after: profile });
  });
}

export async function changeEnrollment(actor: Actor, input: z.output<typeof enrollmentInput>) {
  requirePermission(actor, 'students.manage');
  await db.transaction(async (tx) => {
    const year = await sectionYear(tx, input.sectionId);
    const current = and(eq(enrollments.studentId, input.studentId), eq(enrollments.yearId, year.yearId));
    const [before] = await tx.select().from(enrollments).where(current).for('update');
    required(before);
    await tx
      .update(enrollments)
      .set({ sectionId: input.sectionId, rollNumber: input.rollNumber, usesTransport: input.usesTransport })
      .where(current);
    await audit(tx, actor, {
      action: 'enrollment.changed',
      entity: 'student',
      entityId: input.studentId,
      before,
      after: input,
    });
  });
}

const yearsCovering = (tx: Tx, date: AdDate) =>
  tx
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(and(lte(academicYears.startsOn, date), gte(academicYears.endsOn, date)));

export async function recordLeaving(actor: Actor, { studentId, leftOn, reason }: z.output<typeof leaveInput>) {
  requirePermission(actor, 'students.manage');
  if (leftOn > today()) throw new DomainError('The leaving date cannot be in the future.', 'leftOn');
  await db.transaction(async (tx) => {
    const [open] = await tx
      .update(enrollments)
      .set({ endedOn: leftOn })
      .where(
        and(
          eq(enrollments.studentId, studentId),
          isNull(enrollments.endedOn),
          lte(enrollments.startedOn, leftOn),
          inArray(enrollments.yearId, yearsCovering(tx, leftOn)),
        ),
      )
      .returning();
    if (!open) throw new DomainError('The leaving date must be on or after the first day of this enrollment.', 'leftOn');
    await tx.update(students).set({ status: 'left' }).where(eq(students.id, studentId));
    await audit(tx, actor, { action: 'student.left', entity: 'student', entityId: studentId, after: { leftOn }, reason });
  });
}

export async function replaceCard(actor: Actor, studentId: string) {
  requirePermission(actor, 'students.manage');
  await db.transaction(async (tx) => {
    const [row] = await tx.update(students).set({ cardCode: sql`default` }).where(eq(students.id, studentId)).returning({ id: students.id });
    required(row);
    await audit(tx, actor, { action: 'student.card_replaced', entity: 'student', entityId: studentId });
  });
}

export async function readmit(actor: Actor, studentId: string) {
  requirePermission(actor, 'students.manage');
  await db.transaction(async (tx) => {
    const [reopened] = await tx
      .update(enrollments)
      .set({ endedOn: null })
      .where(
        and(
          eq(enrollments.studentId, studentId),
          inArray(enrollments.yearId, yearsCovering(tx, today())),
        ),
      )
      .returning();
    if (!reopened) throw new DomainError('This student has no enrollment this year.');
    await tx.update(students).set({ status: 'active' }).where(eq(students.id, studentId));
    await audit(tx, actor, { action: 'student.returned', entity: 'student', entityId: studentId });
  });
}

export type ImportRow = Record<string, string>;
export type ImportCheck = { row: number; name: string; status: 'ready' | 'duplicate' | 'error'; message: string };
type CheckedRow = ImportCheck & { input: AdmitInput | null };

const identity = (name: string, parentKey: string, birthDate: string | null) =>
  `${normaliseName(name)}|${parentKey}|${birthDate ?? ''}`;

async function checkRows(executor: Executor, yearId: string, rows: readonly ImportRow[]): Promise<CheckedRow[]> {
  const known = await executor.select().from(students);
  const seen = new Set(known.map((student) => identity(student.name, student.parentKey, student.birthDate)));
  const places = await executor
    .select({ id: sections.id, name: sections.name, className: classes.name })
    .from(sections)
    .innerJoin(classes, eq(classes.id, sections.classId))
    .where(eq(sections.yearId, yearId));
  const sectionIds = new Map(places.map((place) => [normaliseName(sectionLabel(place.className, place.name)), place.id]));
  const taken = await executor
    .select({ sectionId: enrollments.sectionId, rollNumber: enrollments.rollNumber })
    .from(enrollments)
    .where(eq(enrollments.yearId, yearId));
  const rolls = new Set(taken.map((place) => `${place.sectionId}/${place.rollNumber}`));

  return rows.map((raw, index) => {
    const row = index + 2;
    const name = raw.name ?? '';
    const fail = (message: string): CheckedRow => ({ row, name, status: 'error', message, input: null });
    const parsed = importRowInput.safeParse(raw);
    if (!parsed.success) {
      return fail(parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join(' '));
    }
    const { data } = parsed;
    const key = identity(data.name, parentKeyOf(data.father_name, data.mother_name), data.birth_date_bs);
    if (seen.has(key)) {
      return { row, name, status: 'duplicate', message: 'Same name, parents and birth date as another student.', input: null };
    }
    const sectionId = sectionIds.get(normaliseName(sectionLabel(data.class, data.section)));
    if (!sectionId) return fail(`There is no section called ${data.class} ${data.section} this year.`);
    const roll = `${sectionId}/${data.roll_number}`;
    if (rolls.has(roll)) return fail(`Roll number ${data.roll_number} is already used in this section.`);
    if (data.birth_date_bs && data.birth_date_bs >= data.admitted_on_bs) return fail('The birth date must be before admission.');
    seen.add(key);
    rolls.add(roll);
    const input: AdmitInput = {
      name: data.name,
      fatherName: data.father_name,
      motherName: data.mother_name,
      phone: data.phone,
      address: data.address,
      birthDate: data.birth_date_bs,
      admittedOn: data.admitted_on_bs,
      sectionId,
      rollNumber: data.roll_number,
      usesTransport: data.transport,
      chargeAdmission: false,
      fatherEmail: data.father_email,
      motherEmail: data.mother_email,
    };
    return { row, name, status: 'ready', message: '', input };
  });
}

async function importYear(executor: Executor): Promise<string> {
  const year = await yearOn(today(), executor);
  if (!year) throw new DomainError('Add the current school year in Settings first.');
  return year.id;
}

const withoutInput = ({ row, name, status, message }: CheckedRow): ImportCheck => ({ row, name, status, message });

export async function previewImport(actor: Actor, rows: readonly ImportRow[]): Promise<ImportCheck[]> {
  requirePermission(actor, 'students.manage');
  return (await checkRows(db, await importYear(db), rows)).map(withoutInput);
}

export async function importStudents(actor: Actor, rows: readonly ImportRow[]) {
  requirePermission(actor, 'students.manage');
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('student-import'))`);
    const checked = await checkRows(tx, await importYear(tx), rows);
    if (checked.some((row) => row.status === 'error')) throw new DomainError('Fix the rows with errors, then import again.');
    const ready = checked.flatMap((row) => (row.input ? [{ row: row.row, input: row.input }] : []));
    for (const { row, input } of ready) {
      try {
        await admit(tx, actor, input);
      } catch (error) {
        const known = asDomainError(error);
        throw known ? new DomainError(`Row ${row}: ${known.message}`) : error;
      }
    }
    return { added: ready.length, skipped: checked.length - ready.length };
  });
}

export async function promoteStudents(actor: Actor, input: z.output<typeof promoteInput>) {
  requirePermission(actor, 'students.manage');
  return db.transaction(async (tx) => {
    const from = await sectionYear(tx, input.fromSectionId);
    const moving = await tx
      .select()
      .from(enrollments)
      .where(
        and(
          eq(enrollments.sectionId, input.fromSectionId),
          inArray(enrollments.studentId, input.studentIds),
          isNull(enrollments.endedOn),
        ),
      )
      .orderBy(enrollments.rollNumber);
    if (moving.length !== new Set(input.studentIds).size) throw new DomainError('The class list has changed. Reload the page.');
    if (input.toSectionId === 'graduate') {
      const ids = moving.map((row) => row.studentId);
      await tx.update(enrollments).set({ endedOn: from.endsOn }).where(inArray(enrollments.id, moving.map((row) => row.id)));
      await tx.update(students).set({ status: 'graduated' }).where(inArray(students.id, ids));
      await audit(tx, actor, { action: 'students.graduated', entity: 'section', entityId: input.fromSectionId, after: { studentIds: ids } });
      return { moved: moving.length };
    }
    const to = await sectionYear(tx, input.toSectionId);
    if (to.bsYear !== from.bsYear + 1) throw new DomainError('Choose a section in the next school year.', 'toSectionId');
    const [highest] = await tx
      .select({ roll: sql<number>`coalesce(max(${enrollments.rollNumber}), 0)::int` })
      .from(enrollments)
      .where(eq(enrollments.sectionId, input.toSectionId));
    const added = await tx
      .insert(enrollments)
      .values(
        moving.map((row, index) => ({
          studentId: row.studentId,
          yearId: to.yearId,
          sectionId: required(input.toSectionId),
          rollNumber: (highest?.roll ?? 0) + index + 1,
          startedOn: to.startsOn,
          usesTransport: row.usesTransport,
        })),
      )
      .returning({ id: enrollments.id });
    await audit(tx, actor, {
      action: 'students.promoted',
      entity: 'section',
      entityId: input.fromSectionId,
      after: { toSectionId: input.toSectionId, studentIds: input.studentIds },
    });
    return { moved: added.length };
  });
}
