import { hashPassword } from 'better-auth/crypto';
import { and, count, eq, gt, inArray, isNull, ne, or } from 'drizzle-orm';
import type { z } from 'zod';
import { createUser } from '@/features/accounts/service';
import { user } from '@/features/accounts/tables';
import { deliver, queueLinkEmail } from '@/features/notifications/service';
import { students } from '@/features/students/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { audit } from '@/shared/audit';
import { db, type Tx } from '@/shared/db';
import { DomainError, required } from '@/shared/errors';
import { hashToken, newToken } from '@/shared/tokens';
import type { guardianInput } from './input';
import { inviteLifetimeDays } from './rules';
import { families, familySuggestions, guardianInvites, guardians } from './tables';

export async function lockFamilies(tx: Tx, ids: readonly string[]) {
  return tx
    .select()
    .from(families)
    .where(inArray(families.id, [...ids]))
    .orderBy(families.id)
    .for('update');
}

export async function suggestFamily(tx: Tx, student: { id: string; familyId: string; parentKey: string }) {
  const [match] = await tx
    .select({ familyId: students.familyId })
    .from(students)
    .leftJoin(familySuggestions, eq(familySuggestions.studentId, students.id))
    .where(
      and(
        eq(students.parentKey, student.parentKey),
        ne(students.familyId, student.familyId),
        or(isNull(familySuggestions.status), eq(familySuggestions.status, 'confirmed')),
      ),
    )
    .orderBy(students.code)
    .limit(1);
  if (!match) return;
  await tx
    .insert(familySuggestions)
    .values({ studentId: student.id, targetFamilyId: match.familyId })
    .onConflictDoNothing();
}

async function moveGuardians(tx: Tx, from: string, to: string) {
  const moving = await tx.select().from(guardians).where(eq(guardians.familyId, from));
  const present = await tx.select().from(guardians).where(eq(guardians.familyId, to));
  for (const guardian of moving) {
    const twin = present.find((other) => other.email === guardian.email);
    if (!twin) {
      await tx.update(guardians).set({ familyId: to }).where(eq(guardians.id, guardian.id));
      continue;
    }
    if (guardian.userId && !twin.userId) {
      await tx.update(guardians).set({ userId: guardian.userId }).where(eq(guardians.id, twin.id));
    }
    await tx.delete(guardians).where(eq(guardians.id, guardian.id));
  }
}

async function moveStudent(tx: Tx, actor: Actor, studentId: string, to: string, reason: string) {
  const [student] = await tx.select().from(students).where(eq(students.id, studentId)).for('no key update');
  const { familyId: from } = required(student);
  if (from === to) throw new DomainError('That child is already in this family.');
  const locked = await lockFamilies(tx, [from, to]);
  const target = required(locked.find((family) => family.id === to));
  if (target.mergedInto) throw new DomainError('That family has moved. Reload the page.');
  await tx.update(students).set({ familyId: to }).where(eq(students.id, studentId));
  const [left] = await tx.select({ value: count() }).from(students).where(eq(students.familyId, from));
  if (left?.value === 0) {
    await tx
      .update(families)
      .set({ mergedInto: to })
      .where(or(eq(families.id, from), eq(families.mergedInto, from)));
    await tx.update(familySuggestions).set({ targetFamilyId: to }).where(eq(familySuggestions.targetFamilyId, from));
    await moveGuardians(tx, from, to);
  }
  const members = tx.select({ id: students.id }).from(students).where(eq(students.familyId, to));
  await tx
    .update(familySuggestions)
    .set({ status: 'confirmed', decidedAt: new Date(), decidedBy: actor.userId })
    .where(
      and(
        eq(familySuggestions.status, 'pending'),
        eq(familySuggestions.targetFamilyId, to),
        inArray(familySuggestions.studentId, members),
      ),
    );
  await audit(tx, actor, {
    action: 'family.student_moved',
    entity: 'student',
    entityId: studentId,
    before: { familyId: from },
    after: { familyId: to },
    reason,
  });
}

export async function decideSuggestion(actor: Actor, suggestionId: string, decision: 'confirmed' | 'rejected') {
  requirePermission(actor, 'families.manage');
  await db.transaction(async (tx) => {
    const [suggestion] = await tx
      .update(familySuggestions)
      .set({ status: decision, decidedAt: new Date(), decidedBy: actor.userId })
      .where(and(eq(familySuggestions.id, suggestionId), eq(familySuggestions.status, 'pending')))
      .returning();
    if (!suggestion) throw new DomainError('This match has already been decided.');
    await audit(tx, actor, {
      action: `family.match_${decision}`,
      entity: 'student',
      entityId: suggestion.studentId,
      after: { familyId: suggestion.targetFamilyId },
    });
    if (decision === 'confirmed') {
      await moveStudent(tx, actor, suggestion.studentId, suggestion.targetFamilyId, 'Sibling match confirmed');
    }
  });
}

const settleSuggestion = (tx: Tx, actor: Actor, studentId: string, status: 'confirmed' | 'rejected', familyId: string) =>
  tx
    .insert(familySuggestions)
    .values({ studentId, targetFamilyId: familyId, status, decidedAt: new Date(), decidedBy: actor.userId })
    .onConflictDoUpdate({
      target: familySuggestions.studentId,
      set: { status, decidedAt: new Date(), decidedBy: actor.userId },
    });

export async function linkStudent(actor: Actor, studentId: string, familyId: string, reason: string) {
  requirePermission(actor, 'families.manage');
  await db.transaction(async (tx) => {
    await moveStudent(tx, actor, studentId, familyId, reason);
    await settleSuggestion(tx, actor, studentId, 'confirmed', familyId);
  });
}

export async function unlinkStudent(actor: Actor, studentId: string, reason: string) {
  requirePermission(actor, 'families.manage');
  await db.transaction(async (tx) => {
    const [student] = await tx.select().from(students).where(eq(students.id, studentId));
    const { fatherName, familyId } = required(student);
    const [members] = await tx.select({ value: count() }).from(students).where(eq(students.familyId, familyId));
    if ((members?.value ?? 0) < 2) throw new DomainError('This child is already the only one in the family.');
    const [family] = await tx.insert(families).values({ name: fatherName }).returning();
    const to = required(family).id;
    await moveStudent(tx, actor, studentId, to, reason);
    await settleSuggestion(tx, actor, studentId, 'rejected', familyId);
  });
}

export async function addGuardian(actor: Actor, input: z.output<typeof guardianInput>) {
  requirePermission(actor, 'families.manage');
  await db.transaction(async (tx) => {
    const [row] = await tx.insert(guardians).values(input).returning();
    await audit(tx, actor, { action: 'guardian.added', entity: 'family', entityId: input.familyId, after: required(row) });
  });
}

export async function removeGuardian(actor: Actor, guardianId: string) {
  requirePermission(actor, 'families.manage');
  await db.transaction(async (tx) => {
    const [row] = await tx.delete(guardians).where(eq(guardians.id, guardianId)).returning();
    const removed = required(row);
    await audit(tx, actor, {
      action: 'guardian.removed',
      entity: 'family',
      entityId: removed.familyId,
      before: removed,
    });
  });
}

const openInvite = (guardianId: string) =>
  and(
    eq(guardianInvites.guardianId, guardianId),
    isNull(guardianInvites.acceptedAt),
    isNull(guardianInvites.cancelledAt),
  );

export async function inviteGuardian(actor: Actor, guardianId: string) {
  requirePermission(actor, 'families.manage');
  const token = newToken();
  const emailId = await db.transaction(async (tx) => {
    const [guardian] = await tx.select().from(guardians).where(eq(guardians.id, guardianId)).for('update');
    const { familyId, userId, email, name } = required(guardian);
    if (userId) throw new DomainError('This parent already has an account.');
    const undecided = await tx
      .select({ id: familySuggestions.id })
      .from(familySuggestions)
      .innerJoin(students, eq(students.id, familySuggestions.studentId))
      .where(
        and(
          eq(familySuggestions.status, 'pending'),
          or(eq(students.familyId, familyId), eq(familySuggestions.targetFamilyId, familyId)),
        ),
      );
    if (undecided.length > 0) throw new DomainError('Decide the sibling match for this family first.');
    await tx.update(guardianInvites).set({ cancelledAt: new Date() }).where(openInvite(guardianId));
    const [invite] = await tx
      .insert(guardianInvites)
      .values({
        guardianId,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + inviteLifetimeDays * 86_400_000),
        createdBy: actor.userId,
      })
      .returning();
    const inviteId = required(invite).id;
    await audit(tx, actor, { action: 'invite.sent', entity: 'family', entityId: familyId, after: { email } });
    return queueLinkEmail(tx, {
      kind: 'invite',
      eventKey: `invite/${inviteId}`,
      recipient: email,
      recipientName: name,
    });
  });
  await deliver(emailId, { link: `${process.env.APP_URL}/invite/${token}` });
}

export async function cancelInvite(actor: Actor, guardianId: string) {
  requirePermission(actor, 'families.manage');
  await db.transaction(async (tx) => {
    const cancelled = await tx
      .update(guardianInvites)
      .set({ cancelledAt: new Date() })
      .where(openInvite(guardianId))
      .returning();
    if (cancelled.length === 0) throw new DomainError('There is no open invite to cancel.');
    await audit(tx, actor, { action: 'invite.cancelled', entity: 'guardian', entityId: guardianId });
  });
}

const usableInvite = (token: string) =>
  and(
    eq(guardianInvites.tokenHash, hashToken(token)),
    isNull(guardianInvites.acceptedAt),
    isNull(guardianInvites.cancelledAt),
    gt(guardianInvites.expiresAt, new Date()),
  );

export async function findInvite(token: string) {
  const [row] = await db
    .select({ name: guardians.name, email: guardians.email })
    .from(guardianInvites)
    .innerJoin(guardians, eq(guardians.id, guardianInvites.guardianId))
    .where(usableInvite(token));
  return row;
}

export async function acceptInvite(token: string, password: string): Promise<'created' | 'linked'> {
  const passwordHash = await hashPassword(password);
  return db.transaction(async (tx) => {
    const [invite] = await tx
      .update(guardianInvites)
      .set({ acceptedAt: new Date() })
      .where(usableInvite(token))
      .returning();
    if (!invite) throw new DomainError('This link has been used, cancelled, or has expired. Ask the school for a new one.');
    const [guardian] = await tx.select().from(guardians).where(eq(guardians.id, invite.guardianId)).for('update');
    const { email, name, familyId } = required(guardian);
    const [existing] = await tx.select().from(user).where(eq(user.email, email));
    if (existing && existing.role !== 'parent') {
      throw new DomainError('This email belongs to a staff account. Ask the school to use another email.');
    }
    const userId =
      existing?.id ?? (await createUser(tx, { email, name, role: 'parent', passwordHash, mustChangePassword: false }));
    await tx.update(guardians).set({ userId }).where(eq(guardians.id, invite.guardianId));
    await audit(tx, { userId }, { action: 'invite.accepted', entity: 'family', entityId: familyId });
    return existing ? 'linked' : 'created';
  });
}
