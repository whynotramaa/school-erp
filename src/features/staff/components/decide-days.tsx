import { decideDays } from '@/features/staff/actions';
import { formatMonth, type BsMonth } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';

export function DecideDays({ staffId, month, count, who }: { staffId?: string; month: BsMonth; count: number; who?: string }) {
  if (count < 2) return null;
  return (
    <ActionDialog
      trigger={`Decide all ${count}`}
      size="sm"
      title={`Decide ${count} days in ${formatMonth(month)}${who ? ` for ${who}` : ''}`}
      description="This only fills days that are not decided. You can still change one day until payroll is approved."
      action={decideDays}
      fixed={{ month, ...(staffId ? { staffId } : {}) }}
      fields={[
        {
          name: 'payDecision',
          label: 'Pay for the time away',
          kind: 'select',
          blank: 'Choose one',
          options: [
            { value: 'paid', label: 'Paid' },
            { value: 'unpaid', label: 'Unpaid' },
          ],
          wide: true,
        },
      ]}
      submit={`Decide ${count} days`}
    />
  );
}
