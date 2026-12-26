import type { ReactNode } from 'react';
import { cashFlow, collectionsAndExpenses } from '@/features/reports/queries';
import type { Actor } from '@/shared/access/actor';
import { roleCan } from '@/shared/access/permissions';
import { monthEnd, monthStart, type BsMonth } from '@/shared/calendar';
import { DailyMoney } from './daily-money';
import { MoneyFlow } from './money-flow';

async function monthFlow(actor: Actor, month: BsMonth) {
  const from = monthStart(month);
  const to = monthEnd(month);
  if (roleCan(actor.role, 'reports.full')) return cashFlow(actor, from, to);
  const { collections, expenses } = await collectionsAndExpenses(actor, from, to);
  return { collections, expenses, salaries: 0, advances: 0, net: collections - expenses };
}

function meaningOf(net: number): string {
  if (net === 0) return 'As much came in as went out.';
  return net > 0 ? 'More came in than went out.' : 'More went out than came in.';
}

export async function MonthMoney({ actor, month, children }: { actor: Actor; month: BsMonth; children?: ReactNode }) {
  const flow = await monthFlow(actor, month);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <MoneyFlow
          title={flow.net < 0 ? 'Cash short by' : 'Cash left over'}
          meaning={meaningOf(flow.net)}
          result={flow.net}
          lines={[
            { label: 'Fees collected', icon: 'fees', amount: flow.collections },
            { label: 'Expenses', icon: 'expenses', amount: -flow.expenses },
            { label: 'Salaries paid', icon: 'staff', amount: -flow.salaries },
            { label: 'Salary advances', icon: 'payroll', amount: -flow.advances },
          ]}
        />
      <div className="grid gap-4">
        <DailyMoney actor={actor} month={month} />
        {children}
      </div>
    </div>
  );
}
