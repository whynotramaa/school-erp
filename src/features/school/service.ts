import { eq } from 'drizzle-orm';
import type { z } from 'zod';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { audit } from '@/shared/audit';
import { bsMonth, monthEnd, monthStart } from '@/shared/calendar';
import { db } from '@/shared/db';
import { required } from '@/shared/errors';
import type { classInput, gradeBandsInput, holidayInput, sectionInput, settingsInput } from './input';
import { academicYears, classes, holidays, sections, settings } from './tables';

export async function addYear(actor: Actor, bsYear: number) {
  requirePermission(actor, 'settings.manage');
  return db.transaction(async (tx) => {
    const [year] = await tx
      .insert(academicYears)
      .values({
        bsYear,
        startsOn: monthStart(bsMonth(bsYear * 100 + 1)),
        endsOn: monthEnd(bsMonth(bsYear * 100 + 12)),
      })
      .returning();
    const saved = required(year);
    await audit(tx, actor, { action: 'year.added', entity: 'year', entityId: saved.id, after: { bsYear } });
    return saved;
  });
}

export async function addClass(actor: Actor, input: z.output<typeof classInput>) {
  requirePermission(actor, 'settings.manage');
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(classes).values(input).returning();
    const saved = required(row);
    await audit(tx, actor, { action: 'class.added', entity: 'class', entityId: saved.id, after: input });
    return saved;
  });
}

export async function addSection(actor: Actor, input: z.output<typeof sectionInput>) {
  requirePermission(actor, 'settings.manage');
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(sections).values(input).returning();
    const saved = required(row);
    await audit(tx, actor, { action: 'section.added', entity: 'section', entityId: saved.id, after: input });
    return saved;
  });
}

export async function addHoliday(actor: Actor, input: z.output<typeof holidayInput>) {
  requirePermission(actor, 'settings.manage');
  await db.transaction(async (tx) => {
    const [row] = await tx.insert(holidays).values(input).returning();
    await audit(tx, actor, { action: 'holiday.added', entity: 'holiday', entityId: required(row).id, after: input });
  });
}

export async function removeHoliday(actor: Actor, id: string) {
  requirePermission(actor, 'settings.manage');
  await db.transaction(async (tx) => {
    const [row] = await tx.delete(holidays).where(eq(holidays.id, id)).returning();
    await audit(tx, actor, { action: 'holiday.removed', entity: 'holiday', entityId: id, before: required(row) });
  });
}

async function changeSettings(actor: Actor, change: Partial<typeof settings.$inferInsert>) {
  requirePermission(actor, 'settings.manage');
  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(settings).for('update');
    await tx.update(settings).set(change);
    await audit(tx, actor, { action: 'settings.changed', entity: 'settings', entityId: '1', before, after: change });
  });
}

export const updateSettings = (actor: Actor, input: z.output<typeof settingsInput>) => changeSettings(actor, input);

export const updateGradeBands = (actor: Actor, input: z.output<typeof gradeBandsInput>) =>
  changeSettings(actor, { gradeBands: input.bands });
