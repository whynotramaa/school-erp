import { and, asc, desc, eq, gte, isNull, lte } from 'drizzle-orm';
import type { z } from 'zod';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { audit } from '@/shared/audit';
import { today, type AdDate } from '@/shared/calendar';
import { db } from '@/shared/db';
import { DomainError, required } from '@/shared/errors';
import { photoLimitBytes, type expenseInput } from './input';
import { expenseCategories, expensePhotos, expenses } from './tables';

function readPhoto(dataUrl: string): Buffer | null {
  if (dataUrl === '') return null;
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  const image = match?.[1] ? Buffer.from(match[1], 'base64') : null;
  if (!image || image[0] !== 0xff || image[1] !== 0xd8) throw new DomainError('Choose a photo.', 'photo');
  if (image.length > photoLimitBytes) throw new DomainError('The photo is too large.', 'photo');
  return image;
}

export async function addCategory(actor: Actor, name: string) {
  requirePermission(actor, 'expenses.record');
  await db.transaction(async (tx) => {
    const [row] = await tx.insert(expenseCategories).values({ name }).returning();
    await audit(tx, actor, { action: 'category.added', entity: 'expense_category', entityId: required(row).id, after: { name } });
  });
}

export async function recordExpense(actor: Actor, { photo, ...input }: z.output<typeof expenseInput>) {
  requirePermission(actor, 'expenses.record');
  if (input.date > today()) throw new DomainError('The date cannot be in the future.', 'date');
  const image = readPhoto(photo);
  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(expenses)
      .values({ ...input, recordedBy: actor.userId })
      .returning();
    const { id } = required(row);
    if (image) await tx.insert(expensePhotos).values({ expenseId: id, image });
    await audit(tx, actor, { action: 'expense.recorded', entity: 'expense', entityId: id, after: input });
  });
}

export async function voidExpense(actor: Actor, expenseId: string, reason: string) {
  requirePermission(actor, 'expenses.void');
  await db.transaction(async (tx) => {
    const [row] = await tx
      .update(expenses)
      .set({ voidedAt: new Date(), voidReason: reason })
      .where(and(eq(expenses.id, expenseId), isNull(expenses.voidedAt)))
      .returning();
    if (!row) throw new DomainError('This expense has already been cancelled.');
    await audit(tx, actor, { action: 'expense.cancelled', entity: 'expense', entityId: expenseId, before: row, reason });
  });
}

export const listCategories = () => db.select().from(expenseCategories).orderBy(asc(expenseCategories.name));

export function listExpenses(actor: Actor, from: AdDate, to: AdDate) {
  requirePermission(actor, 'expenses.record');
  return db
    .select({
      id: expenses.id,
      date: expenses.date,
      category: expenseCategories.name,
      amount: expenses.amount,
      mode: expenses.mode,
      note: expenses.note,
      voidedAt: expenses.voidedAt,
      voidReason: expenses.voidReason,
      photoOf: expensePhotos.expenseId,
    })
    .from(expenses)
    .innerJoin(expenseCategories, eq(expenseCategories.id, expenses.categoryId))
    .leftJoin(expensePhotos, eq(expensePhotos.expenseId, expenses.id))
    .where(and(gte(expenses.date, from), lte(expenses.date, to)))
    .orderBy(desc(expenses.date), desc(expenses.createdAt));
}

export async function getPhoto(actor: Actor, expenseId: string): Promise<Buffer> {
  requirePermission(actor, 'expenses.record');
  const [row] = await db.select().from(expensePhotos).where(eq(expensePhotos.expenseId, expenseId));
  return required(row).image;
}
