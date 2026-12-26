'use server';

import { after } from 'next/server';
import { deliverAll } from '@/features/notifications/service';
import { action } from '@/shared/access/action';
import { correctionInput } from './input';
import * as attendance from './service';

export const correctAttendance = action('attendance.correct', correctionInput, async (actor, input) => {
  const emailIds = await attendance.correctAttendance(actor, input);
  after(() => deliverAll(emailIds));
});
