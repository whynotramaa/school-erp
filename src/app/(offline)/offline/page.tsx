import type { Metadata } from 'next';
import { TextLink } from '@/shared/layout/text-link';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'No internet' };

export default function OfflinePage() {
  return (
    <Page>
      <PageHeader title="There is no internet" note="Two pages still work. What you save is sent when the internet returns." />
      <ul className="grid gap-4">
        <li>
          <TextLink href="/attendance/take" prefetch={false}>
            Take attendance
          </TextLink>
        </li>
        <li>
          <TextLink href="/fees/collect" prefetch={false}>
            Collect fees
          </TextLink>
        </li>
      </ul>
    </Page>
  );
}
