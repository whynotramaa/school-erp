import { offlineClasses } from '@/features/attendance/queries';
import { answer, asActor } from '@/shared/access/route';

export const GET = () => asActor(async (actor) => answer(await offlineClasses(actor)));
