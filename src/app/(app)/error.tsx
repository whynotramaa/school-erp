'use client';

import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Page, PageHeader } from '@/shared/ui/page';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <Page>
      <PageHeader title="This page did not load" />
      <div className="grid justify-items-start gap-4">
        <Alert variant="problem" title="The server could not finish this request.">
          Nothing was changed. If it keeps happening, tell the Admin which page you were on.
        </Alert>
        <Button onClick={reset}>Try again</Button>
      </div>
    </Page>
  );
}
