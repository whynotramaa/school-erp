import type { Metadata } from 'next';
import { saveSettings } from '@/features/school/actions';
import { getSettings } from '@/features/school/queries';
import { requirePage } from '@/shared/access/session';
import { weekdayName } from '@/shared/calendar';
import { ActionForm } from '@/shared/forms/action-form';
import { SettingsNav } from '@/shared/layout/sections-nav';
import { Card, CardBody } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  await requirePage('settings.manage');
  const school = await getSettings();
  return (
    <Page>
      <PageHeader title="Settings" note="The school name, address, phone and email appear on receipts, report cards and emails." />
      <SettingsNav />
      <Card>
        <CardBody>
          <ActionForm
            action={saveSettings}
            submit="Save settings"
            fields={[
              { name: 'schoolName', label: 'School name', value: school.schoolName },
              { name: 'address', label: 'Address', value: school.address },
              { name: 'phone', optional: true, label: 'Phone', kind: 'tel', value: school.phone },
              { name: 'email', optional: true, label: 'Email', kind: 'email', value: school.email },
              {
                name: 'weeklyHoliday',
                label: 'Weekly holiday',
                kind: 'select',
                value: school.weeklyHoliday,
                options: Array.from({ length: 7 }, (_, day) => ({ value: day, label: weekdayName(day) })),
              },
              { name: 'paidLeaveDays', label: 'Paid leave for staff, days a year', kind: 'number', value: school.paidLeaveDays },
            ]}
          />
        </CardBody>
      </Card>
    </Page>
  );
}
