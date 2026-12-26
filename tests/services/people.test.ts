import { eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearAttempts, reserveAttempt, setDisabled } from '@/features/accounts/service';
import { session, user } from '@/features/accounts/tables';
import {
  acceptInvite,
  addGuardian,
  cancelInvite,
  decideSuggestion,
  findInvite,
  inviteGuardian,
  unlinkStudent,
} from '@/features/families/service';
import { listSuggestions } from '@/features/families/queries';
import { familySuggestions, guardianInvites, guardians } from '@/features/families/tables';
import { addSection, addYear } from '@/features/school/service';
import { importStudents, previewImport, promoteStudents, recordLeaving, updateProfile } from '@/features/students/service';
import { enrollments, students } from '@/features/students/tables';
import { bsText, today } from '@/shared/calendar';
import { db } from '@/shared/db';
import { required } from '@/shared/errors';
import { hashToken } from '@/shared/tokens';
import { createWorld, fakeEmails, unique, type World } from './world';

let world: World;
beforeAll(async () => {
  world = await createWorld();
});
beforeEach(() => {
  fakeEmails();
});

const suggestionFor = async (studentId: string) =>
  (await db.select().from(familySuggestions).where(eq(familySuggestions.studentId, studentId)))[0];

const parents = () => {
  const tag = unique();
  return { fatherName: `Hari ${tag}`, motherName: `Gita ${tag}` };
};

describe('sibling matching', () => {
  it('suggests once, ignoring capitals and spaces', async () => {
    const names = parents();
    const first = await world.admit(names);
    const second = await world.admit({ fatherName: `  ${names.fatherName.toUpperCase()} `, motherName: names.motherName });
    expect(await suggestionFor(first.id)).toBeUndefined();
    expect(await suggestionFor(second.id)).toMatchObject({ status: 'pending', targetFamilyId: first.familyId });
    expect((await listSuggestions(world.admin)).some((row) => row.student.id === second.id)).toBe(true);
  });

  it('never asks again after a rejection, even when a name is edited', async () => {
    const names = parents();
    await world.admit(names);
    const second = await world.admit(names);
    await decideSuggestion(world.admin, required(await suggestionFor(second.id)).id, 'rejected');
    await updateProfile(world.admin, { ...second, studentId: second.id, phone: '9800000000' });
    expect(await suggestionFor(second.id)).toMatchObject({ status: 'rejected' });
    const [after] = await db.select().from(students).where(eq(students.id, second.id));
    expect(after?.familyId).toBe(second.familyId);
  });

  it('creates one suggestion for a sibling admitted later', async () => {
    const names = parents();
    const first = await world.admit(names);
    const second = await world.admit(names);
    await decideSuggestion(world.admin, required(await suggestionFor(second.id)).id, 'confirmed');
    const third = await world.admit(names);
    const pending = (await listSuggestions(world.admin)).filter((row) => row.targetFamilyId === first.familyId);
    expect(pending.map((row) => row.student.id)).toEqual([third.id]);
    expect(pending[0]?.members).toHaveLength(2);
  });

  it('can undo a wrong link', async () => {
    const names = parents();
    const first = await world.admit(names);
    const second = await world.admit(names);
    await decideSuggestion(world.admin, required(await suggestionFor(second.id)).id, 'confirmed');
    await unlinkStudent(world.admin, second.id, 'Different family');
    const [after] = await db.select().from(students).where(eq(students.id, second.id));
    expect(after?.familyId).not.toBe(first.familyId);
    expect(await suggestionFor(second.id)).toMatchObject({ status: 'rejected' });
  });
});

describe('parent invites', () => {
  const invited = async () => {
    const child = await world.admit();
    const email = `invite-${unique()}@parents.example`;
    await addGuardian(world.admin, { familyId: child.familyId, name: 'Parent', email, phone: '' });
    const [guardian] = await db.select().from(guardians).where(eq(guardians.email, email));
    const { id } = required(guardian);
    await inviteGuardian(world.admin, id);
    const token = `known-token-for-${id}`;
    await db.update(guardianInvites).set({ tokenHash: hashToken(token) }).where(eq(guardianInvites.guardianId, id));
    return { child, email, guardianId: id, token };
  };

  it('works once', async () => {
    const { token, email } = await invited();
    expect(await findInvite(token)).toMatchObject({ email });
    const attempts = await Promise.allSettled([acceptInvite(token, 'long-password-1'), acceptInvite(token, 'long-password-2')]);
    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(1);
    expect(await db.select().from(user).where(eq(user.email, email))).toHaveLength(1);
  });

  it('stops working when cancelled or expired', async () => {
    const cancelled = await invited();
    await cancelInvite(world.admin, cancelled.guardianId);
    await expect(acceptInvite(cancelled.token, 'long-password-1')).rejects.toThrow('used, cancelled, or has expired');
    const expired = await invited();
    await db.update(guardianInvites).set({ expiresAt: new Date(0) }).where(eq(guardianInvites.guardianId, expired.guardianId));
    await expect(acceptInvite(expired.token, 'long-password-1')).rejects.toThrow('used, cancelled, or has expired');
  });

  it('waits for the sibling decision', async () => {
    const names = parents();
    await world.admit(names);
    const second = await world.admit({ ...names, fatherEmail: `wait-${unique()}@parents.example` });
    const [guardian] = await db.select().from(guardians).where(eq(guardians.familyId, second.familyId));
    await expect(inviteGuardian(world.admin, required(guardian).id)).rejects.toThrow('Decide the sibling match');
  });
});

describe('import', () => {
  it('adds 400 students once', async () => {
    const { sectionId, classId } = await world.makeClass(null);
    const section = await addSection(world.admin, { yearId: world.year.id, classId, name: 'B' });
    const [label] = await db.query.classes.findMany({ where: (row, { eq: same }) => same(row.id, classId) });
    const tag = unique();
    const rows = Array.from({ length: 400 }, (_, index) => ({
      name: `Import ${tag} ${index}`,
      father_name: `Father ${tag} ${index}`,
      mother_name: `Mother ${tag} ${index}`,
      class: required(label).name,
      section: index % 2 === 0 ? 'A' : 'B',
      roll_number: String(1 + Math.floor(index / 2)),
      birth_date_bs: '2072-05-10',
      admitted_on_bs: '2082-01-05',
      phone: '',
      address: '',
      father_email: '',
      mother_email: '',
      transport: 'no',
    }));
    expect((await previewImport(world.admin, rows)).every((row) => row.status === 'ready')).toBe(true);
    expect(await importStudents(world.admin, rows)).toEqual({ added: 400, skipped: 0 });
    expect(await importStudents(world.admin, rows)).toEqual({ added: 0, skipped: 400 });
    expect(await db.select().from(enrollments).where(eq(enrollments.sectionId, sectionId))).toHaveLength(200);
    expect(await db.select().from(enrollments).where(eq(enrollments.sectionId, section.id))).toHaveLength(200);
  });

  it('explains each bad row and saves nothing', async () => {
    const rows = [{ name: 'Only a name' }];
    const [check] = await previewImport(world.admin, rows);
    expect(check).toMatchObject({ row: 2, status: 'error' });
    await expect(importStudents(world.admin, rows)).rejects.toThrow('Fix the rows');
  });
});

it('refuses a roll number twice in a section', async () => {
  const { sectionId } = await world.makeClass(null);
  await world.admit({ sectionId, rollNumber: 5 });
  await expect(world.admit({ sectionId, rollNumber: 5 })).rejects.toMatchObject({ cause: { constraint: 'enrollment_roll_unique' } });
});

it('moves a class up and keeps last year', async () => {
  const { sectionId, classId } = await world.makeClass(null);
  const staying = await world.admit({ sectionId });
  const leaving = await world.admit({ sectionId });
  await recordLeaving(world.admin, { studentId: leaving.id, leftOn: today(), reason: 'Moved away' });
  const next = await addYear(world.admin, world.year.bsYear + 1);
  const target = await addSection(world.admin, { yearId: next.id, classId, name: 'A' });
  expect(
    await promoteStudents(world.admin, { fromSectionId: sectionId, toSectionId: target.id, studentIds: [staying.id] }),
  ).toEqual({ moved: 1 });
  const history = await db.select().from(enrollments).where(eq(enrollments.studentId, staying.id));
  expect(history.map((row) => row.sectionId).toSorted()).toEqual([sectionId, target.id].toSorted());
  await expect(
    promoteStudents(world.admin, { fromSectionId: sectionId, toSectionId: target.id, studentIds: [leaving.id] }),
  ).rejects.toThrow('class list has changed');
  expect(bsText(next.startsOn)).toBe(`${next.bsYear}-01-01`);
});

describe('accounts', () => {
  it('lock after five failures and open after a success', async () => {
    const name = `user-${unique()}`;
    const results = [];
    for (let attempt = 0; attempt < 6; attempt += 1) results.push(await reserveAttempt(name, 5));
    expect(results).toEqual([true, true, true, true, true, false]);
    await clearAttempts(name);
    expect(await reserveAttempt(name, 5)).toBe(true);
  });

  it('lose their sessions when disabled', async () => {
    const teacher = await world.teacher();
    await db.insert(session).values({ id: unique(), token: unique(), userId: teacher.userId, expiresAt: new Date(Date.now() + 1e6) });
    await setDisabled(world.admin, teacher.userId, true);
    expect(await db.select().from(session).where(eq(session.userId, teacher.userId))).toHaveLength(0);
    await expect(setDisabled(world.admin, world.admin.userId, true)).rejects.toThrow('your own account');
  });
});
