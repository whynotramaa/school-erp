'use server';

import { after } from 'next/server';
import { deliverAll } from '@/features/notifications/service';
import { action } from '@/shared/access/action';
import { reviewInput } from './input';
import * as sync from './service';

export const settleReview = action('sync.review', reviewInput, async (actor, input) => {
  const emailIds = await sync.settleReview(actor, input);
  after(() => deliverAll(emailIds));
});
