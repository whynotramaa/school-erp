import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { changePassword } from '@/features/accounts/actions';
import { newPasswordFields } from '@/features/accounts/components/password-fields';
import { getSignedIn } from '@/shared/access/session';
import { ActionForm } from '@/shared/forms/action-form';

export const metadata: Metadata = { title: 'Change password' };

export default async function ChangePasswordPage() {
  const signedIn = await getSignedIn();
  if (!signedIn) redirect('/sign-in');
  return (
    <>
      <div className="grid gap-2">
        <h1 className="text-xl font-medium">Change your password</h1>
        {signedIn.mustChangePassword && (
          <p className="text-muted-foreground">The password you were given works once. Choose your own to continue.</p>
        )}
      </div>
      <ActionForm
        action={changePassword}
        fields={[{ name: 'currentPassword', label: 'Current password', kind: 'password', wide: true }, ...newPasswordFields('newPassword')]}
        submit="Save password"
      />
    </>
  );
}
