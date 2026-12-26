import type { Metadata } from 'next';
import { AccountantHome } from '@/features/reports/components/accountant-home';
import { AdminHome } from '@/features/reports/components/admin-home';
import { ParentHome } from '@/features/reports/components/parent-home';
import { TeacherHome } from '@/features/reports/components/teacher-home';
import { requireSignedIn } from '@/shared/access/session';
import { formatDate, today, weekdayName, weekdayOf } from '@/shared/calendar';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Home' };

const homes = { admin: AdminHome, accountant: AccountantHome, teacher: TeacherHome, parent: ParentHome };

export default async function HomePage() {
  const { actor, name } = await requireSignedIn();
  const Home = homes[actor.role];
  const date = today();
  return (
    <Page>
      <PageHeader title={`Namaste, ${name.split(' ')[0]}`} note={`${weekdayName(weekdayOf(date))}, ${formatDate(date)}`} />
      <Home actor={actor} />
    </Page>
  );
}
