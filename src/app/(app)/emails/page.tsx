import type { Metadata } from 'next';
import { decideEmail } from '@/features/notifications/actions';
import { emailKinds, EmailState } from '@/features/notifications/email-state';
import { emailSummary, emailViews, listEmails, type EmailView } from '@/features/notifications/queries';
import { dailyLimit, dailyWarning } from '@/features/notifications/rules';
import { requirePage } from '@/shared/access/session';
import { formatInstant } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable, type Column } from '@/shared/layout/data-table';
import { Filters } from '@/shared/layout/filters';
import { Pager } from '@/shared/layout/pager';
import { pageNumber, readQuery, type SearchParams } from '@/shared/layout/query';
import { Alert } from '@/shared/ui/alert';
import { Card } from '@/shared/ui/card';
import { Meter } from '@/shared/ui/meter';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Emails' };

type Email = Awaited<ReturnType<typeof listEmails>>['rows'][number];

const viewNames: Record<EmailView, string> = {
  waiting: 'Waiting for you',
  scheduled: 'Scheduled',
  sent: 'Sent',
  cancelled: 'Cancelled',
};

function Decision({ email }: { email: Email }) {
  const isLink = email.kind === 'invite' || email.kind === 'passwordReset';
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {!isLink && (
        <ActionDialog
          trigger={email.state === 'held' ? 'Send' : 'Try again'}
          size="sm"
          title={`Send this email to ${email.recipient}?`}
          {...(email.state === 'unknown' ? { description: 'It may already have arrived. Check in Resend first, or the parent could get it twice.' } : {})}
          action={decideEmail}
          fixed={{ id: email.id, decision: 'send' }}
          submit="Send email"
        />
      )}
      <ActionDialog
        trigger="Do not send"
        size="sm"
        title="Close this email without sending it?"
        action={decideEmail}
        fixed={{ id: email.id, decision: 'cancel' }}
        submit="Do not send"
      />
    </div>
  );
}

export default async function EmailsPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePage('emails.manage');
  const query = await readQuery(searchParams);
  const view = emailViews.find((name) => name === query('view')) ?? 'waiting';
  const page = pageNumber(query('page'));
  const [{ rows, hasMore }, summary] = await Promise.all([listEmails(actor, view, page), emailSummary(actor)]);
  const decide: Column<Email>[] = [
    { head: 'Problem', cell: (email) => email.lastError ?? 'Synced on a later day', wide: true },
    { head: 'Decide', cell: (email) => <Decision email={email} />, actions: true },
  ];
  return (
    <Page>
      <PageHeader title="Emails" note={`${summary.today} of ${dailyLimit} used today. The count starts again at 5:45 in the morning.`} />
      <div className="grid gap-4">
        {summary.today >= dailyWarning && (
          <Alert variant="waiting" title={`${summary.today} emails today, close to the limit of ${dailyLimit}`}>
            Emails over the limit appear under Waiting for you. You can send them tomorrow.
          </Alert>
        )}
        <Meter label="Emails used today" value={summary.today} max={dailyLimit} hot={summary.today >= dailyWarning} />
        <Filters
          path="/emails"
          fields={[
            { name: 'view', label: 'Show', kind: 'select', value: view, options: emailViews.map((name) => ({ value: name, label: viewNames[name] })) },
          ]}
        />
        <Card>
          <DataTable
            rows={rows}
            rowKey={(email) => email.id}
            empty={view === 'waiting' ? 'No email is waiting for a decision.' : 'No emails here yet.'}
            columns={[
              {
                head: 'Email',
                cell: (email) => (
                  <>
                    <span className="block">{[emailKinds[email.kind], email.context.studentName].filter(Boolean).join(', ')}</span>
                    <span className="block text-sm break-all text-muted-foreground">{email.recipient}</span>
                  </>
                ),
              },
              { head: 'State', cell: (email) => <EmailState state={email.state} /> },
              { head: 'Time', cell: (email) => formatInstant(email.sentAt ?? email.sendAt), wide: true },
              ...(view === 'waiting' ? decide : []),
            ]}
          />
        </Card>
        <Pager path="/emails" query={{ view }} page={page} hasMore={hasMore} />
      </div>
    </Page>
  );
}
