'use server';

import { after } from 'next/server';
import { z } from 'zod';
import { action } from '@/shared/access/action';
import { idInput } from '@/shared/input';
import { decideEmail as decide, deliver } from './service';

const decisionInput = z.object({ id: idInput, decision: z.enum(['send', 'cancel']) });

export const decideEmail = action('emails.manage', decisionInput, async (actor, input) => {
  const id = await decide(actor, input.id, input.decision);
  if (id) after(() => deliver(id));
});
