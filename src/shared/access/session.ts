import { eq } from 'drizzle-orm';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { guardians } from '@/features/families/tables';
import { staff } from '@/features/staff/tables';
import { db } from '@/shared/db';
import { DomainError } from '@/shared/errors';
import { idInput } from '@/shared/input';
import { roles, type Actor, type Role } from './actor';
import { auth } from './auth';
import { roleCan, type Permission } from './permissions';

export type SignedIn = { actor: Actor; name: string; mustChangePassword: boolean };

const asRole = (value: unknown): Role | undefined => roles.find((role) => role === value);

async function actorFor(userId: string, role: Role): Promise<Actor | null> {
  switch (role) {
    case 'admin':
    case 'accountant':
      return { role, userId };
    case 'teacher': {
      const [person] = await db.select({ id: staff.id }).from(staff).where(eq(staff.userId, userId));
      return person ? { role, userId, staffId: person.id } : null;
    }
    case 'parent': {
      const rows = await db
        .selectDistinct({ familyId: guardians.familyId })
        .from(guardians)
        .where(eq(guardians.userId, userId));
      return { role, userId, familyIds: rows.map((row) => row.familyId) };
    }
  }
}

export const getSignedIn = cache(async (): Promise<SignedIn | null> => {
  const current = await auth.api.getSession({ headers: await headers() });
  const role = asRole(current?.user.role);
  if (!current || !role || current.user.banned) return null;
  const actor = await actorFor(current.user.id, role);
  return actor && { actor, name: current.user.name, mustChangePassword: current.user.mustChangePassword === true };
});

export async function requireSignedIn(): Promise<SignedIn> {
  const signedIn = await getSignedIn();
  if (!signedIn) redirect('/sign-in');
  if (signedIn.mustChangePassword) redirect('/change-password');
  return signedIn;
}

export async function requirePage<Allowed extends Permission>(permission: Allowed): Promise<Actor> {
  const { actor } = await requireSignedIn();
  if (!roleCan(actor.role, permission)) redirect('/');
  return actor;
}

export const pageId = (value: string): string => {
  const id = idInput.safeParse(value);
  return id.success ? id.data : notFound();
};

export async function orNotFound<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof DomainError) notFound();
    throw error;
  }
}
