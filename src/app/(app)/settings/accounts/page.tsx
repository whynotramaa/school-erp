import type { Metadata } from 'next';
import { createAccount, resetPassword, setDisabled } from '@/features/accounts/actions';
import { listAccounts } from '@/features/accounts/queries';
import { roleNames } from '@/features/accounts/role-names';
import { requirePage } from '@/shared/access/session';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable } from '@/shared/layout/data-table';
import { SettingsNav } from '@/shared/layout/sections-nav';
import { Badge } from '@/shared/ui/badge';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Accounts' };

type Account = Awaited<ReturnType<typeof listAccounts>>[number];

function AccountActions({ account }: { account: Account }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {account.role !== 'parent' && !account.disabled && (
        <ActionDialog
          trigger="New password"
          size="sm"
          title={`Give ${account.name} a new password?`}
          description="Their old password stops working now, and they are signed out everywhere."
          action={resetPassword}
          fixed={{ userId: account.id }}
          submit="Make a new password"
        />
      )}
      <ActionDialog
        trigger={account.disabled ? 'Turn on' : 'Turn off'}
        size="sm"
        title={account.disabled ? `Let ${account.name} sign in again?` : `Stop ${account.name} from signing in?`}
        {...(account.disabled ? {} : { description: 'They are signed out everywhere at once. Their past entries stay.' })}
        action={setDisabled}
        fixed={{ userId: account.id, disabled: !account.disabled }}
        submit={account.disabled ? 'Turn on' : 'Turn off'}
        destructive={!account.disabled}
      />
    </div>
  );
}

export default async function AccountsPage() {
  const actor = await requirePage('accounts.manage');
  const accounts = await listAccounts(actor);
  return (
    <Page>
      <PageHeader title="Accounts" note="Teachers get an account on the Staff page. Parents get one by invite, on their family’s page." />
      <SettingsNav />
      <Card>
        <CardHeader
          title={`${accounts.length} accounts`}
          action={
            <ActionDialog
              trigger="Add an office account"
              size="sm"
              title="Add an office account"
              action={createAccount}
              fields={[
                { name: 'name', label: 'Name', wide: true },
                { name: 'email', label: 'Email', kind: 'email' },
                {
                  name: 'role',
                  label: 'Role',
                  kind: 'select',
                  value: 'accountant',
                  options: [
                    { value: 'accountant', label: roleNames.accountant },
                    { value: 'admin', label: roleNames.admin },
                  ],
                },
              ]}
              submit="Create account"
            />
          }
        />
        <DataTable
          rows={accounts}
          rowKey={(account) => account.id}
          empty=""
          columns={[
            {
              head: 'Name',
              cell: (account) => (
                <>
                  <span className="block">{account.id === actor.userId ? `${account.name} (you)` : account.name}</span>
                  <span className="block text-sm break-all text-muted-foreground">{account.username?.toUpperCase() ?? account.email}</span>
                </>
              ),
            },
            { head: 'Role', cell: (account) => roleNames[account.role], wide: true },
            { head: 'Status', cell: (account) => (account.disabled ? <Badge variant="locked">Off</Badge> : 'On') },
            { head: 'Change', cell: (account) => account.id !== actor.userId && <AccountActions account={account} />, actions: true },
          ]}
        />
      </Card>
    </Page>
  );
}
