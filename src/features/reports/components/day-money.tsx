import { collectionsAndExpenses, pendingDues } from '@/features/reports/queries';
import type { Actor } from '@/shared/access/actor';
import type { AdDate } from '@/shared/calendar';
import { formatMoney } from '@/shared/money';
import { Stat } from '@/shared/ui/stat';

export async function DayMoney({ actor, date, dues = true }: { actor: Actor; date: AdDate; dues?: boolean }) {
  const [day, owed] = await Promise.all([collectionsAndExpenses(actor, date, date), dues ? pendingDues(actor) : null]);
  return (
    <div className={dues ? 'grid gap-4 md:grid-cols-3' : 'grid gap-4 md:grid-cols-2'}>
      <Stat label="Collected" icon="fees" tone="mint" value={formatMoney(day.collections)} />
      <Stat label="Expenses" icon="expenses" tone="peach" value={formatMoney(day.expenses)} />
      {owed !== null && <Stat label="Families owe now" icon="invoices" tone="honey" value={formatMoney(owed)} />}
    </div>
  );
}
