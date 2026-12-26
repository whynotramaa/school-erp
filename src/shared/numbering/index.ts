import { sql } from 'drizzle-orm';
import { numberCounters } from '@/features/school/tables';
import type { Tx } from '@/shared/db';

async function nextValue(tx: Tx, scope: string, bsYear: number): Promise<number> {
  const [row] = await tx
    .insert(numberCounters)
    .values({ scope, bsYear, lastValue: 1 })
    .onConflictDoUpdate({
      target: [numberCounters.scope, numberCounters.bsYear],
      set: { lastValue: sql`${numberCounters.lastValue} + 1` },
    })
    .returning();
  if (!row) throw new Error('The counter returned no value');
  return row.lastValue;
}

export const nextStudentCode = async (tx: Tx) => `STU-${String(await nextValue(tx, 'STU', 0)).padStart(5, '0')}`;

export const nextStaffCode = async (tx: Tx) => `TCH-${String(await nextValue(tx, 'TCH', 0)).padStart(3, '0')}`;

export const nextReceiptNumber = async (tx: Tx, bsYear: number) =>
  `REC-${bsYear}-${String(await nextValue(tx, 'REC', bsYear)).padStart(4, '0')}`;
