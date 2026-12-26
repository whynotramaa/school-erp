import { offlineFamilies } from '@/features/fees/queries';
import { answer, asActor } from '@/shared/access/route';

export const GET = () => asActor(async (actor) => answer(await offlineFamilies(actor)));
