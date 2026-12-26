'use server';

import { APIError } from 'better-auth/api';
import { headers } from 'next/headers';
import type { z } from 'zod';
import { action, failure, fieldMessages, reportFailure, type ActionResult } from '@/shared/access/action';
import { auth } from '@/shared/access/auth';
import { getSignedIn } from '@/shared/access/session';
import {
  accountInput,
  changePasswordInput,
  disableInput,
  forgotPasswordInput,
  resetInput,
  resetPasswordInput,
  signInInput,
} from './input';
import * as accounts from './service';

export const createAccount = action('accounts.manage', accountInput, async (actor, input) => ({
  credentials: await accounts.createOfficeAccount(actor, input),
}));

export const resetPassword = action('accounts.manage', resetInput, async (actor, input) => ({
  credentials: await accounts.resetStaffPassword(actor, input.userId),
}));

export const setDisabled = action('accounts.manage', disableInput, (actor, input) =>
  accounts.setDisabled(actor, input.userId, input.disabled),
);

const attemptsPerAccount = 5;
const attemptsPerAddress = 100;
const resetsPerAccount = 3;
const tooMany = 'Too many tries. Wait 15 minutes, or ask the Admin for help.';

async function addressAllowed(purpose: string): Promise<boolean> {
  const header = process.env.CLIENT_IP_HEADER;
  const address = header ? (await headers()).get(header)?.split(',')[0]?.trim() : undefined;
  return address ? accounts.reserveAttempt(`${purpose}-address/${address}`, attemptsPerAddress) : true;
}

function parse<Schema extends z.ZodType>(schema: Schema, raw: unknown) {
  const input = schema.safeParse(raw);
  return input.success
    ? { ok: true as const, data: input.data }
    : failure('Check the highlighted fields.', fieldMessages(input.error));
}

export async function signIn(raw: unknown): Promise<ActionResult<void>> {
  const input = parse(signInInput, raw);
  if (!input.ok) return input;
  const { name, password } = input.data;
  const attempt = `sign-in/${name}`;
  try {
    const allowed = (await addressAllowed('sign-in')) && (await accounts.reserveAttempt(attempt, attemptsPerAccount));
    if (!allowed) return failure(tooMany);
    const request = { headers: await headers() };
    if (name.includes('@')) await auth.api.signInEmail({ ...request, body: { email: name, password } });
    else await auth.api.signInUsername({ ...request, body: { username: name, password } });
    await accounts.clearAttempts(attempt);
    return { ok: true, data: undefined };
  } catch (error) {
    if (!(error instanceof APIError)) return reportFailure(error);
    return error.body?.code === 'BANNED_USER'
      ? failure('This account is disabled. Ask the Admin.')
      : failure('That name and password do not match.');
  }
}

export async function signOut(): Promise<void> {
  await auth.api.signOut({ headers: await headers() });
}

export async function requestPasswordReset(raw: unknown): Promise<ActionResult<{ notice: string }>> {
  const input = parse(forgotPasswordInput, raw);
  if (!input.ok) return input;
  const { email } = input.data;
  try {
    const allowed = (await addressAllowed('reset')) && (await accounts.reserveAttempt(`reset/${email}`, resetsPerAccount));
    if (!allowed) return failure(tooMany);
    await auth.api.requestPasswordReset({ body: { email } });
    return { ok: true, data: { notice: 'If that email has an account, a link is on its way. It works for one hour.' } };
  } catch (error) {
    return reportFailure(error);
  }
}

export async function finishPasswordReset(raw: unknown): Promise<ActionResult<{ goTo: string }>> {
  const input = parse(resetPasswordInput, raw);
  if (!input.ok) return input;
  try {
    const { token, newPassword } = input.data;
    await auth.api.resetPassword({ body: { token, newPassword } });
    return { ok: true, data: { goTo: '/sign-in' } };
  } catch (error) {
    return error instanceof APIError ? failure('This link has been used or has expired. Ask for a new one.') : reportFailure(error);
  }
}

export async function changePassword(raw: unknown): Promise<ActionResult<{ goTo: string }>> {
  const signedIn = await getSignedIn();
  if (!signedIn) return failure('Your sign-in has expired. Sign in again.');
  const input = parse(changePasswordInput, raw);
  if (!input.ok) return input;
  const { userId } = signedIn.actor;
  const attempt = `change-password/${userId}`;
  try {
    if (!(await accounts.reserveAttempt(attempt, attemptsPerAccount))) return failure(tooMany);
    const { currentPassword, newPassword } = input.data;
    await auth.api.changePassword({
      headers: await headers(),
      body: { currentPassword, newPassword, revokeOtherSessions: true },
    });
    await accounts.clearAttempts(attempt);
    await accounts.passwordChanged(userId);
    return { ok: true, data: { goTo: '/' } };
  } catch (error) {
    if (!(error instanceof APIError)) return reportFailure(error);
    return failure('Your current password is not right.', { currentPassword: 'This is not your current password.' });
  }
}
