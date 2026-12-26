import Link from 'next/link';
import { Button } from '@/shared/ui/button';
import { Page, PageHeader } from '@/shared/ui/page';

export default function NotFound() {
  return (
    <Page>
      <PageHeader title="Not found" note="This page does not exist, or your account cannot open it." />
      <Button asChild>
        <Link href="/">Go to Home</Link>
      </Button>
    </Page>
  );
}
