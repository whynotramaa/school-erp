import { Resend } from 'resend';
import { recordWebhook } from '@/features/notifications/service';
import { errorCode, logEvent } from '@/shared/log';

const refused = () => new Response(null, { status: 401 });

export async function POST(request: Request) {
  const { RESEND_WEBHOOK_SECRET: webhookSecret, RESEND_API_KEY: apiKey } = process.env;
  if (!webhookSecret || !apiKey) return new Response(null, { status: 503 });
  const id = request.headers.get('svix-id');
  const timestamp = request.headers.get('svix-timestamp');
  const signature = request.headers.get('svix-signature');
  if (!id || !timestamp || !signature) return refused();
  const payload = await request.text();
  let event;
  try {
    event = new Resend(apiKey).webhooks.verify({ payload, headers: { id, timestamp, signature }, webhookSecret });
  } catch {
    return refused();
  }
  try {
    if ('email_id' in event.data) await recordWebhook(event.type, event.data.email_id, new Date(event.created_at));
    return new Response(null, { status: 204 });
  } catch (error) {
    logEvent('webhook.failed', { code: errorCode(error) });
    return new Response(null, { status: 500 });
  }
}
