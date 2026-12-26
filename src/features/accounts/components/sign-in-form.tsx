'use client';

import { useState } from 'react';
import { signIn } from '@/features/accounts/actions';
import type { ActionResult } from '@/shared/access/action';
import { FormField } from '@/shared/forms/fields';
import { callAction } from '@/shared/forms/use-action';
import { ActionButton } from '@/shared/ui/action-button';
import { Alert } from '@/shared/ui/alert';

export function SignInForm() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Extract<ActionResult, { ok: false }> | null>(null);
  return (
    <form
      noValidate
      className="grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const entered = Object.fromEntries(new FormData(event.currentTarget));
        setBusy(true);
        setProblem(null);
        const result = await callAction(() => signIn(entered));
        if (result.ok) {
          window.location.assign('/');
          return;
        }
        setBusy(false);
        setProblem(result);
      }}
    >
      <FormField id="name" spec={{ name: 'name', label: 'Email or Teacher ID', kind: 'signInName' }} error={problem?.fields.name} />
      <FormField id="password" spec={{ name: 'password', label: 'Password', kind: 'password' }} error={problem?.fields.password} />
      {problem && Object.keys(problem.fields).length === 0 && <Alert variant="problem" title={problem.message} />}
      <ActionButton
        type="submit"
        className="w-full"
        state={busy ? 'busy' : 'idle'}
        labels={{ idle: 'Sign in', busy: 'Signing in', done: 'Signed in' }}
      />
    </form>
  );
}
