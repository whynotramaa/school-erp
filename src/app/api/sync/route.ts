import { after } from 'next/server';
import { deliverAll } from '@/features/notifications/service';
import { entryInput } from '@/features/sync/input';
import { submitEntry } from '@/features/sync/service';
import { answer, asActor } from '@/shared/access/route';

export const POST = (request: Request) =>
  asActor(async (actor) => {
    const body: unknown = await request.json().catch(() => null);
    const entry = entryInput.safeParse(body);
    if (!entry.success) return answer({ message: 'This entry could not be read.' }, 400);
    const { result, emailIds } = await submitEntry(actor, entry.data);
    after(() => deliverAll(emailIds));
    return answer(result);
  });
