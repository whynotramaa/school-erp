import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { asDomainError } from '@/shared/db/errors';
import { errorCode, logEvent } from '@/shared/log';
import type { Actor } from './actor';
import { roleCan, type Permission } from './permissions';
import { getSignedIn } from './session';

export type ActionResult<Data = unknown> =
  | { ok: true; data: Data }
  | { ok: false; message: string; fields: Record<string, string> };

export type Followup = {
  goTo?: string;
  notice?: string;
  credentials?: { signInName: string; password: string } | null;
};

export type FormAction = (raw: unknown) => Promise<ActionResult<Followup | void>>;

export const failure = (message: string, fields: Record<string, string> = {}): ActionResult<never> => ({
  ok: false,
  message,
  fields,
});

export function fieldMessages(error: z.ZodError): Record<string, string> {
  return Object.fromEntries(error.issues.toReversed().map((issue) => [issue.path.join('.'), issue.message]));
}

export function reportFailure(error: unknown): ActionResult<never> {
  const known = asDomainError(error);
  if (known) return failure(known.message, known.field ? { [known.field]: known.message } : {});
  logEvent('action.failed', { code: errorCode(error) });
  return failure('Something went wrong. Nothing was saved. Try again.');
}

export function action<Schema extends z.ZodType, Data>(
  permission: Permission,
  schema: Schema,
  handler: (actor: Actor, input: z.output<Schema>) => Promise<Data>,
): (raw: unknown) => Promise<ActionResult<Data>> {
  return async (raw) => {
    const signedIn = await getSignedIn();
    if (!signedIn) return failure('Your sign-in has expired. Sign in again.');
    if (signedIn.mustChangePassword) return failure('Change your password first.');
    if (!roleCan(signedIn.actor.role, permission)) return failure('You do not have access to this.');
    const input = schema.safeParse(raw);
    if (!input.success) return failure('Check the highlighted fields.', fieldMessages(input.error));
    try {
      const data = await handler(signedIn.actor, input.data);
      revalidatePath('/', 'layout');
      return { ok: true, data };
    } catch (error) {
      return reportFailure(error);
    }
  };
}
