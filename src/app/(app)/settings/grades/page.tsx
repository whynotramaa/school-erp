import type { Metadata } from 'next';
import { GradeBandsForm } from '@/features/school/components/grade-bands-form';
import { getSettings } from '@/features/school/queries';
import { requirePage } from '@/shared/access/session';
import { SettingsNav } from '@/shared/layout/sections-nav';
import { Alert } from '@/shared/ui/alert';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Grades' };

export default async function GradesPage() {
  await requirePage('settings.manage');
  const { gradeBands } = await getSettings();
  return (
    <Page>
      <PageHeader title="Grades" note="A change applies the next time you publish results. Report cards already published stay as they are." />
      <SettingsNav />
      <div className="grid gap-4">
        <Alert title="Check these with the current government directive">
          They start with the published NEB scale for Classes 11 and 12. The school must confirm them for its own classes.
        </Alert>
        <GradeBandsForm bands={gradeBands} />
      </div>
    </Page>
  );
}
