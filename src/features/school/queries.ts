import { and, asc, desc, eq, gte, lte } from 'drizzle-orm';
import { today, weekdayOf, type AdDate } from '@/shared/calendar';
import { db, type Executor } from '@/shared/db';
import { required } from '@/shared/errors';
import { academicYears, classes, holidays, sections, settings } from './tables';

export const getSettings = async (executor: Executor = db) => required((await executor.select().from(settings))[0]);

export const listYears = () => db.select().from(academicYears).orderBy(desc(academicYears.bsYear));

export async function yearOn(date: AdDate, executor: Executor = db) {
  const [year] = await executor
    .select()
    .from(academicYears)
    .where(and(lte(academicYears.startsOn, date), gte(academicYears.endsOn, date)));
  return year;
}

export const currentYear = () => yearOn(today());

export const listClasses = () => db.select().from(classes).orderBy(asc(classes.position));

export async function listSections(yearId: string) {
  const rows = await db
    .select({ id: sections.id, name: sections.name, classId: classes.id, className: classes.name })
    .from(sections)
    .innerJoin(classes, eq(classes.id, sections.classId))
    .where(eq(sections.yearId, yearId))
    .orderBy(asc(classes.position), asc(sections.name));
  return rows.map((row) => ({ ...row, label: sectionLabel(row.className, row.name) }));
}

export const sectionLabel = (className: string, sectionName: string) => `${className} ${sectionName}`;

export const listHolidays = (from: AdDate, to: AdDate, executor: Executor = db) =>
  executor
    .select()
    .from(holidays)
    .where(and(gte(holidays.date, from), lte(holidays.date, to)))
    .orderBy(asc(holidays.date));

export async function holidayName(date: AdDate, executor: Executor = db): Promise<string | null> {
  const { weeklyHoliday } = await getSettings(executor);
  if (weekdayOf(date) === weeklyHoliday) return 'the weekly holiday';
  const [holiday] = await executor.select().from(holidays).where(eq(holidays.date, date));
  return holiday?.name ?? null;
}

export async function letterhead() {
  const { schoolName, address, phone, email } = await getSettings();
  return { schoolName, address, phone, email };
}
