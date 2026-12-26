import type { Metadata } from 'next';
import { newPasswordFields } from '@/features/accounts/components/password-fields';
import { acceptInvite } from '@/features/families/actions';
import { findInvite } from '@/features/families/service';
import { ActionForm } from '@/shared/forms/action-form';
import { Alert } from '@/shared/ui/alert';

export const metadata: Metadata = { title: 'Parent account', referrer: 'no-referrer' };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await findInvite(token);
  if (!invite) {
    return (
      <>
        <h1 className="text-xl font-medium">This link no longer works</h1>
        <Alert title="It has been used, cancelled, or has expired">Ask the school office to send a new invite.</Alert>
      </>
    );
  }
  return (
    <>
      <div className="grid gap-2">
        <h1 className="text-xl font-medium">Welcome, {invite.name}</h1>
        <p className="text-muted-foreground">
          Choose a password for {invite.email}. You will see attendance, fees and report cards for every child in your family.
        </p>
      </div>
      <ActionForm action={acceptInvite} fixed={{ token }} fields={newPasswordFields('password')} submit="Create account" />
    </>
  );
}
