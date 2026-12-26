import type { Metadata } from 'next';
import { requestPasswordReset } from '@/features/accounts/actions';
import { ActionForm } from '@/shared/forms/action-form';
import { TextLink } from '@/shared/layout/text-link';

export const metadata: Metadata = { title: 'Forgot password' };

export default function ForgotPasswordPage() {
  return (
    <>
      <div className="grid gap-2">
        <h1 className="text-xl font-medium">Forgot your password?</h1>
        <p className="text-muted-foreground">We send a link to the email on your account. Teachers ask the Admin instead.</p>
      </div>
      <ActionForm
        action={requestPasswordReset}
        fields={[{ name: 'email', label: 'Email', kind: 'email', wide: true }]}
        submit="Send the link"
      />
      <p className="text-sm">
        <TextLink href="/sign-in">Back to sign in</TextLink>
      </p>
    </>
  );
}
