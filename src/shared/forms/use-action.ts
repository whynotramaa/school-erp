'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ActionResult, Followup, FormAction } from '@/shared/access/action';
import type { ActionState } from '@/shared/ui/action-button';

type Reply = { message: string; fields: Record<string, string>; followup: Followup };

const nothing: Reply = { message: '', fields: {}, followup: {} };
const unreachable = 'The server did not answer. Check your internet, reload the page, and try again.';

export async function callAction<Data>(run: () => Promise<ActionResult<Data>>): Promise<ActionResult<Data>> {
  try {
    return await run();
  } catch {
    return { ok: false, message: unreachable, fields: {} };
  }
}

export function useAction(action: FormAction) {
  const router = useRouter();
  const [state, setState] = useState<ActionState>('idle');
  const [reply, setReply] = useState<Reply>(nothing);

  const send = async (raw: unknown): Promise<Followup | null> => {
    setState('busy');
    setReply(nothing);
    const result = await callAction(() => action(raw));
    if (!result.ok) {
      setState('idle');
      setReply({ ...nothing, message: result.message, fields: result.fields });
      return null;
    }
    const followup = result.data ?? {};
    if (followup.goTo) {
      router.push(followup.goTo);
      return followup;
    }
    setReply({ ...nothing, followup });
    setState('done');
    setTimeout(() => setState('idle'), 1600);
    return followup;
  };

  return { state, reply, send, clear: () => setReply(nothing) };
}
