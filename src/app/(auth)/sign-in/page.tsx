import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignInForm } from '@/features/accounts/components/sign-in-form';
import { getSignedIn } from '@/shared/access/session';
import { readQuery, type SearchParams } from '@/shared/layout/query';
import { TextLink } from '@/shared/layout/text-link';
import { Alert } from '@/shared/ui/alert';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  if (await getSignedIn()) redirect('/');
  const query = await readQuery(searchParams);
  return (
    <>
      <h1 className="text-xl font-medium">Sign in</h1>
      {query('ready') && <Alert title="Your password is saved. Sign in with your email." />}
      {query('linked') && (
        <Alert title="You already have an account">The children are now on it. Sign in with the password you already use.</Alert>
      )}
      <SignInForm />
      <p className="text-sm text-muted-foreground">
        <TextLink href="/forgot-password">Forgot your password?</TextLink> Teachers ask the Admin for a new one.
      </p>
    </>
  );
}
