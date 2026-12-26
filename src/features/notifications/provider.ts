import { Resend } from 'resend';

export type Email = { to: string; subject: string; html: string; text: string };

export type SendOutcome =
  | { kind: 'accepted'; id: string }
  | { kind: 'refused'; message: string }
  | { kind: 'keyReused' }
  | { kind: 'noAnswer'; message: string };

export type CancelOutcome = 'cancelled' | 'refused' | 'noAnswer';
export type LookupOutcome = 'waiting' | 'sent' | 'cancelled' | 'failed' | 'noAnswer';

export type EmailProvider = {
  send(email: Email, options: { key: string; sendAt: Date | null }): Promise<SendOutcome>;
  cancel(id: string): Promise<CancelOutcome>;
  lookup(id: string): Promise<LookupOutcome>;
};

type ProviderError = { name: string; message: string; statusCode: number | null };

const temporaryErrors = new Set([
  'application_error',
  'concurrent_idempotent_requests',
  'internal_server_error',
  'rate_limit_exceeded',
]);

const isTemporary = (error: ProviderError): boolean =>
  temporaryErrors.has(error.name) || error.statusCode === null || error.statusCode >= 500;

const refusalText = (error: ProviderError): string => {
  if (error.name === 'daily_quota_exceeded') return 'The daily email limit was reached.';
  if (error.name === 'monthly_quota_exceeded') return 'The monthly email limit was reached.';
  return `Resend refused the email (${error.name}).`;
};

const lookupStates: Record<string, LookupOutcome> = {
  bounced: 'failed',
  canceled: 'cancelled',
  failed: 'failed',
  queued: 'waiting',
  scheduled: 'waiting',
  suppressed: 'failed',
};

const stateOf = (event: string): LookupOutcome => lookupStates[event.replace(/^email\./, '')] ?? 'sent';

function resendProvider(apiKey: string, from: string): EmailProvider {
  const client = new Resend(apiKey);
  return {
    async send(email, { key, sendAt }) {
      const { data, error } = await client.emails.send(
        { from, ...email, ...(sendAt ? { scheduledAt: sendAt.toISOString() } : {}) },
        { idempotencyKey: key },
      );
      if (data) return { kind: 'accepted', id: data.id };
      if (error.name === 'invalid_idempotent_request') return { kind: 'keyReused' };
      return isTemporary(error)
        ? { kind: 'noAnswer', message: 'Resend did not answer.' }
        : { kind: 'refused', message: refusalText(error) };
    },
    async cancel(id) {
      const { data, error } = await client.emails.cancel(id);
      if (data) return 'cancelled';
      return isTemporary(error) ? 'noAnswer' : 'refused';
    },
    async lookup(id) {
      const { data } = await client.emails.get(id);
      return data ? stateOf(data.last_event) : 'noAnswer';
    },
  };
}

function logProvider(): EmailProvider {
  const emails = new Map<string, { sendAt: Date; cancelled: boolean }>();
  return {
    async send(email, { key, sendAt }) {
      emails.set(key, { sendAt: sendAt ?? new Date(), cancelled: false });
      process.stdout.write(`${JSON.stringify({ event: 'email.preview', subject: email.subject, text: email.text })}\n`);
      return { kind: 'accepted', id: key };
    },
    async cancel(id) {
      const email = emails.get(id);
      if (email && email.sendAt <= new Date()) return 'refused';
      if (email) email.cancelled = true;
      return 'cancelled';
    },
    async lookup(id) {
      const email = emails.get(id);
      if (email?.cancelled) return 'cancelled';
      return email && email.sendAt > new Date() ? 'waiting' : 'sent';
    },
  };
}

const missingProvider: EmailProvider = {
  send: async () => ({ kind: 'refused', message: 'Email is not set up yet.' }),
  cancel: async () => 'refused',
  lookup: async () => 'noAnswer',
};

function fromEnvironment(): EmailProvider {
  const { RESEND_API_KEY, EMAIL_FROM, EMAIL_PROVIDER } = process.env;
  if (RESEND_API_KEY && EMAIL_FROM) return resendProvider(RESEND_API_KEY, EMAIL_FROM);
  return EMAIL_PROVIDER === 'log' ? logProvider() : missingProvider;
}

let current: EmailProvider | undefined;

export const emailProvider = (): EmailProvider => (current ??= fromEnvironment());

export function replaceEmailProvider(provider: EmailProvider): void {
  current = provider;
}
