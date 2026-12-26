import type { Metadata } from 'next';
import Link from 'next/link';
import { SignOut } from '@/features/accounts/components/sign-out';
import { roleNames } from '@/features/accounts/role-names';
import { requireSignedIn } from '@/shared/access/session';
import { DeviceEntries } from '@/shared/offline/device-entries';
import { Button } from '@/shared/ui/button';
import { Page, PageHeader, Section } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'My account' };

export default async function AccountPage() {
  const { actor, name } = await requireSignedIn();
  return (
    <Page>
      <PageHeader title={name} note={roleNames[actor.role]} />
      {actor.role !== 'parent' && <DeviceEntries />}
      <Section title="Password">
        <Button asChild variant="secondary" className="justify-self-start">
          <Link href="/change-password">Change password</Link>
        </Button>
      </Section>
      <Section title="Sign out" note="This also removes saved classes, families and entries from this device.">
        <SignOut />
      </Section>
    </Page>
  );
}
