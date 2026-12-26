import { and, asc, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import { students } from '@/features/students/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { db } from '@/shared/db';
import { required } from '@/shared/errors';
import { families, familySuggestions, guardianInvites, guardians } from './tables';

export async function listSuggestions(actor: Actor) {
  requirePermission(actor, 'families.manage');
  const suggestions = await db
    .select({ id: familySuggestions.id, targetFamilyId: familySuggestions.targetFamilyId, student: students })
    .from(familySuggestions)
    .innerJoin(students, eq(students.id, familySuggestions.studentId))
    .where(eq(familySuggestions.status, 'pending'))
    .orderBy(asc(students.code));
  if (suggestions.length === 0) return [];
  const members = await db
    .select()
    .from(students)
    .where(inArray(students.familyId, [...new Set(suggestions.map((row) => row.targetFamilyId))]))
    .orderBy(asc(students.code));
  return suggestions.map((row) => ({
    ...row,
    members: members.filter((member) => member.familyId === row.targetFamilyId),
  }));
}

export async function getFamily(actor: Actor, familyId: string) {
  requirePermission(actor, 'families.manage');
  const [family] = await db.select().from(families).where(eq(families.id, familyId));
  const { name, mergedInto } = required(family);
  const [children, parents, invites, pending] = await Promise.all([
    db.select().from(students).where(eq(students.familyId, familyId)).orderBy(asc(students.code)),
    db.select().from(guardians).where(eq(guardians.familyId, familyId)).orderBy(asc(guardians.createdAt)),
    db
      .select({ invite: guardianInvites })
      .from(guardianInvites)
      .innerJoin(guardians, eq(guardians.id, guardianInvites.guardianId))
      .where(eq(guardians.familyId, familyId))
      .orderBy(desc(guardianInvites.createdAt)),
    db
      .select({ id: familySuggestions.id })
      .from(familySuggestions)
      .innerJoin(students, eq(students.id, familySuggestions.studentId))
      .where(
        and(
          eq(familySuggestions.status, 'pending'),
          or(eq(students.familyId, familyId), eq(familySuggestions.targetFamilyId, familyId)),
        ),
      ),
  ]);
  return {
    id: familyId,
    name,
    mergedInto,
    children,
    hasPendingMatch: pending.length > 0,
    guardians: parents.map((guardian) => ({
      ...guardian,
      invite: invites.find((row) => row.invite.guardianId === guardian.id)?.invite ?? null,
    })),
  };
}

export async function searchStudentsToLink(actor: Actor, familyId: string, search: string) {
  requirePermission(actor, 'families.manage');
  if (search.length < 2) return [];
  const rows = await db
    .select({ id: students.id, code: students.code, name: students.name, fatherName: students.fatherName, familyId: students.familyId })
    .from(students)
    .innerJoin(families, eq(families.id, students.familyId))
    .where(and(isNull(families.mergedInto), or(ilike(students.name, `%${search}%`), ilike(students.code, `%${search}%`))))
    .orderBy(asc(students.code))
    .limit(20);
  return rows.filter((row) => row.familyId !== familyId);
}

export type Suggestion = Awaited<ReturnType<typeof listSuggestions>>[number];
