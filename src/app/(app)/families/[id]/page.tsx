import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { addGuardian, cancelInvite, inviteGuardian, linkStudent, removeGuardian, unlinkStudent } from '@/features/families/actions';
import { getFamily, searchStudentsToLink } from '@/features/families/queries';
import { orNotFound, pageId, requirePage } from '@/shared/access/session';
import { formatInstant } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable } from '@/shared/layout/data-table';
import { Filters } from '@/shared/layout/filters';
import { readQuery, type SearchParams } from '@/shared/layout/query';
import { TextLink } from '@/shared/layout/text-link';
import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader, Section } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Family' };

type Guardian = Awaited<ReturnType<typeof getFamily>>['guardians'][number];

function accountState({ userId, invite }: Guardian) {
  if (userId) return { badge: <Badge variant="done">Has an account</Badge>, open: false };
  if (invite && !invite.acceptedAt && !invite.cancelledAt) {
    return invite.expiresAt > new Date()
      ? { badge: <Badge variant="invited">Invited, until {formatInstant(invite.expiresAt)}</Badge>, open: true }
      : { badge: <Badge variant="problem">Invite expired</Badge>, open: false };
  }
  return { badge: <Badge>No account</Badge>, open: false };
}

function GuardianActions({ guardian }: { guardian: Guardian }) {
  const { open } = accountState(guardian);
  const fixed = { guardianId: guardian.id };
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {!guardian.userId && (
        <ActionDialog
          trigger={guardian.invite ? 'Send again' : 'Invite'}
          size="sm"
          title={`Invite ${guardian.name}?`}
          description={`A link goes to ${guardian.email}. It works once and expires after 7 days. An earlier link stops working.`}
          action={inviteGuardian}
          fixed={fixed}
          submit="Send invite"
        />
      )}
      {open && (
        <ActionDialog
          trigger="Cancel invite"
          size="sm"
          title={`Cancel the invite to ${guardian.name}?`}
          description="The link in the email stops working."
          action={cancelInvite}
          fixed={fixed}
          submit="Cancel invite"
        />
      )}
      <ActionDialog
        trigger="Remove"
        size="sm"
        title={`Remove ${guardian.name}?`}
        description="They stop receiving emails and can no longer see these children."
        action={removeGuardian}
        fixed={fixed}
        submit="Remove parent"
        destructive
      />
    </div>
  );
}

export default async function FamilyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const actor = await requirePage('families.manage');
  const family = await orNotFound(getFamily(actor, pageId((await params).id)));
  if (family.mergedInto) redirect(`/families/${family.mergedInto}`);
  const search = (await readQuery(searchParams))('search');
  const found = await searchStudentsToLink(actor, family.id, search);
  return (
    <Page>
      <PageHeader
        back={{ href: '/students', label: 'Students' }}
        title={`Family of ${family.name}`}
        actions={
          <Button asChild variant="secondary">
            <Link href={`/fees/families/${family.id}`}>Fees</Link>
          </Button>
        }
      />
      {family.hasPendingMatch && (
        <Alert variant="waiting" title="A sibling match is waiting for this family" className="mb-4">
          <TextLink href="/families">Decide it</TextLink> before you invite the parents.
        </Alert>
      )}
      <Section title="Children">
        <Card>
          <DataTable
            rows={family.children}
            rowKey={(child) => child.id}
            empty="No children."
            columns={[
              { head: 'Name', cell: (child) => <TextLink href={`/students/${child.id}`}>{child.name}</TextLink> },
              { head: 'ID', cell: (child) => child.code },
              { head: 'Status', cell: (child) => (child.status === 'active' ? 'Active' : 'Not active'), wide: true },
              ...(family.children.length > 1
                ? [
                    {
                      head: 'Change',
                      actions: true,
                      cell: (child: (typeof family.children)[number]) => (
                        <ActionDialog
                          trigger="Not in this family"
                          size="sm"
                          title={`Move ${child.name} out?`}
                          description="The child gets their own family. Invoices already issued do not change."
                          action={unlinkStudent}
                          fixed={{ studentId: child.id }}
                          fields={[{ name: 'reason', label: 'Reason', kind: 'longText' }]}
                          submit="Move out"
                          destructive
                        />
                      ),
                    },
                  ]
                : []),
            ]}
          />
        </Card>
      </Section>
      <Section title="Parents" note="Each parent has their own account and sees every child here.">
        <Card>
          <CardHeader
            title="Contacts"
            action={
              <ActionDialog
                trigger="Add a parent"
                size="sm"
                title="Add a parent"
                action={addGuardian}
                fixed={{ familyId: family.id }}
                fields={[
                  { name: 'name', label: 'Name', wide: true },
                  { name: 'email', label: 'Email', kind: 'email' },
                  { name: 'phone', optional: true, label: 'Phone', kind: 'tel' },
                ]}
                submit="Add parent"
              />
            }
          />
          <DataTable
            rows={family.guardians}
            rowKey={(guardian) => guardian.id}
            empty="No parent email yet, so absence emails cannot be sent."
            columns={[
              {
                head: 'Parent',
                cell: (guardian) => (
                  <>
                    <span className="block">{guardian.name}</span>
                    <span className="block text-sm break-all text-muted-foreground">{guardian.email}</span>
                  </>
                ),
              },
              { head: 'Account', cell: (guardian) => accountState(guardian).badge },
              { head: 'Change', cell: (guardian) => <GuardianActions guardian={guardian} />, actions: true },
            ]}
          />
        </Card>
      </Section>
      <Section title="Link a child by hand" note="Use this when the parents’ names are spelled differently.">
        <Filters path={`/families/${family.id}`} fields={[{ name: 'search', label: 'Child’s name or student ID', value: search }]} />
        {search && (
          <Card>
            <DataTable
              rows={found}
              rowKey={(student) => student.id}
              empty="No other child matches."
              columns={[
                { head: 'Name', cell: (student) => student.name },
                { head: 'ID', cell: (student) => student.code },
                { head: 'Father', cell: (student) => student.fatherName, wide: true },
                {
                  head: 'Change',
                  actions: true,
                  cell: (student) => (
                    <ActionDialog
                      trigger="Add to family"
                      size="sm"
                      title={`Add ${student.name} to this family?`}
                      description="If the child is alone in their old family, that family’s parents and credit move too."
                      action={linkStudent}
                      fixed={{ studentId: student.id, familyId: family.id }}
                      fields={[{ name: 'reason', label: 'Reason', kind: 'longText' }]}
                      submit="Add to family"
                    />
                  ),
                },
              ]}
            />
          </Card>
        )}
      </Section>
    </Page>
  );
}
