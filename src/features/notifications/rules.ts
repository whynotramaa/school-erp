import { dateOf, type AdDate } from '@/shared/calendar';
import type { notificationStates } from './tables';

export type NotificationState = (typeof notificationStates)[number];

export const correctionWindowMinutes = 60;
export const dailyWarning = 80;
export const dailyLimit = 100;
export const keyLifetimeHours = 23;

export const windowEnd = (syncedAt: Date): Date => new Date(syncedAt.getTime() + correctionWindowMinutes * 60_000);

export type SendPlan = { state: 'pending' | 'held'; sendAt: Date };

export const planOnSync = (attendanceDate: AdDate, syncedAt: Date): SendPlan => ({
  state: dateOf(syncedAt) === attendanceDate ? 'pending' : 'held',
  sendAt: windowEnd(syncedAt),
});

export function planOnCorrectionToAbsent(
  attendanceDate: AdDate,
  syncedAt: Date,
  now: Date,
  sendLate: boolean,
): SendPlan {
  const original = windowEnd(syncedAt);
  if (dateOf(now) !== attendanceDate) return { state: sendLate ? 'pending' : 'held', sendAt: now };
  return { state: 'pending', sendAt: now < original ? original : now };
}

export type PresentStep = 'cancelNow' | 'askResendToCancel' | 'sendCorrection' | 'reviewByHand' | 'nothing';

export function planOnCorrectionToPresent(state: NotificationState, wasAttempted: boolean): PresentStep {
  switch (state) {
    case 'held':
    case 'failed':
      return 'cancelNow';
    case 'pending':
      return wasAttempted ? 'askResendToCancel' : 'cancelNow';
    case 'scheduled':
      return 'askResendToCancel';
    case 'sent':
      return 'sendCorrection';
    case 'unknown':
      return 'reviewByHand';
    case 'cancelled':
      return 'nothing';
  }
}
