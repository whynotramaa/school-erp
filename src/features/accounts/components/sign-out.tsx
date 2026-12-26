'use client';

import { useState } from 'react';
import { signOut } from '@/features/accounts/actions';
import { syncNow } from '@/shared/offline/device';
import { signOutCheck, type SignOutCheck } from '@/shared/offline/rules';
import { clearDevice, readQueue } from '@/shared/offline/store';
import { ActionButton } from '@/shared/ui/action-button';
import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';

type Problem = Exclude<SignOutCheck, 'clear'> | 'offline';

const explanations: Record<Problem, { title: string; text: string }> = {
  refuse: {
    title: 'A payment has not reached the server',
    text: 'Signing out would delete the only record of that money. Connect to the internet and sync first.',
  },
  warn: {
    title: 'Attendance has not reached the server',
    text: 'Signing out deletes it from this device. You would have to take it again.',
  },
  offline: { title: 'There is no internet', text: 'Connect to the internet to sign out.' },
};

export function SignOut() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  const leave = async (confirmed: boolean) => {
    setBusy(true);
    setProblem(null);
    await syncNow();
    const check = signOutCheck(await readQueue());
    if (check === 'refuse' || (check === 'warn' && !confirmed)) {
      setProblem(check);
      setBusy(false);
      return;
    }
    try {
      await signOut();
      await clearDevice();
      window.location.assign('/sign-in');
    } catch {
      setProblem('offline');
      setBusy(false);
    }
  };

  return (
    <div className="grid justify-items-start gap-4">
      {problem && (
        <Alert variant="problem" title={explanations[problem].title} className="w-full">
          {explanations[problem].text}
        </Alert>
      )}
      <div className="flex flex-wrap gap-2">
        <ActionButton
          variant="secondary"
          state={busy ? 'busy' : 'idle'}
          labels={{ idle: 'Sign out', busy: 'Signing out', done: 'Signed out' }}
          onClick={() => void leave(false)}
        />
        {problem === 'warn' && (
          <Button variant="destructive" onClick={() => void leave(true)}>
            Delete it and sign out
          </Button>
        )}
      </div>
    </div>
  );
}
