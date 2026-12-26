import { and, eq, isNull, lte, or } from 'drizzle-orm';
import type { Actor } from '@/shared/access/actor';
import { audit } from '@/shared/audit';
import { bsMonthOf, type AdDate, type BsMonth } from '@/shared/calendar';
import type { Tx } from '@/shared/db';
import { DomainError, required } from '@/shared/errors';
import { rateFor } from './rules';
import { feeHeads, feeRates, oneOffCharges } from './tables';

export async function headAndRate(tx: Tx, kind: 'admission' | 'exam', classId: string, month: BsMonth) {
  const [head] = await tx.select().from(feeHeads).where(eq(feeHeads.kind, kind));
  const { id } = required(head);
  const rates = await tx
    .select()
    .from(feeRates)
    .where(
      and(
        eq(feeRates.feeHeadId, id),
        lte(feeRates.effectiveFrom, month),
        or(eq(feeRates.classId, classId), isNull(feeRates.classId)),
      ),
    );
  return { feeHeadId: id, amount: rateFor(rates, id, classId, month) };
}

export async function chargeAdmission(
  tx: Tx,
  actor: Actor,
  { studentId, classId, admittedOn }: { studentId: string; classId: string; admittedOn: AdDate },
) {
  const billingMonth = bsMonthOf(admittedOn);
  const { feeHeadId, amount } = await headAndRate(tx, 'admission', classId, billingMonth);
  if (!amount) throw new DomainError('Set an admission fee for this class first.', 'chargeAdmission');
  const charge = { studentId, feeHeadId, amount, billingMonth, description: 'Admission fee', createdBy: actor.userId };
  const [row] = await tx.insert(oneOffCharges).values(charge).returning();
  await audit(tx, actor, { action: 'charge.added', entity: 'student', entityId: studentId, after: required(row) });
}
