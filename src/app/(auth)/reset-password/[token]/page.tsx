import type { Metadata } from 'next';
import { finishPasswordReset } from '@/features/accounts/actions';
import { ActionForm } from '@/shared/forms/action-form';
import { newPasswordFields } from '@/features/accounts/components/password-fields';

export const metadata: Metadata = { title: 'New password', referrer: 'no-referrer' };

export default async function ResetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <>
      <h1 className="text-xl font-medium">Choose a new password</h1>
      <ActionForm action={finishPasswordReset} fixed={{ token }} fields={newPasswordFields('newPassword')} submit="Save password" />
    </>
  );
}
