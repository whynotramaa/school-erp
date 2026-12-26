import { asDomainError } from '@/shared/db/errors';
import { errorCode, logEvent } from '@/shared/log';
import type { Actor } from './actor';
import { getSignedIn } from './session';

const privately = { 'cache-control': 'private, no-store' };

export const answer = (body: unknown, status = 200): Response => Response.json(body, { status, headers: privately });

export async function asActor(work: (actor: Actor) => Promise<Response>): Promise<Response> {
  try {
    const signedIn = await getSignedIn();
    if (!signedIn || signedIn.mustChangePassword) return answer({ message: 'Sign in again.' }, 401);
    return await work(signedIn.actor);
  } catch (error) {
    const known = asDomainError(error);
    if (known) return answer({ message: known.message }, 403);
    logEvent('request.failed', { code: errorCode(error) });
    return answer({ message: 'Something went wrong.' }, 500);
  }
}
