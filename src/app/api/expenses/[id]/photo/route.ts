import { getPhoto } from '@/features/expenses/service';
import { asActor } from '@/shared/access/route';
import { DomainError } from '@/shared/errors';
import { idInput } from '@/shared/input';

export const GET = (_request: Request, { params }: { params: Promise<{ id: string }> }) =>
  asActor(async (actor) => {
    const id = idInput.safeParse((await params).id);
    if (!id.success) throw new DomainError('Not found.');
    const image = await getPhoto(actor, id.data);
    return new Response(new Uint8Array(image), {
      headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' },
    });
  });
