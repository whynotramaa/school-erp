import { bigint, date, integer, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { AdDate, BsMonth } from '@/shared/calendar';
import type { Paisa } from '@/shared/money';

export const id = () => uuid('id').primaryKey().defaultRandom();
export const paisa = (name: string) => bigint(name, { mode: 'number' }).$type<Paisa>();
export const adDate = (name: string) => date(name, { mode: 'string' }).$type<AdDate>();
export const bsMonth = (name: string) => integer(name).$type<BsMonth>();
export const instant = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
export const createdAt = () => instant('created_at').notNull().defaultNow();
export const userRef = (name: string) => text(name);
