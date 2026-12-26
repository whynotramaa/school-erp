import { describe, expect, it } from 'vitest';
import { adDate } from '@/shared/calendar';
import { planOnCorrectionToAbsent, planOnCorrectionToPresent, planOnSync } from './rules';

const day = adDate('2026-12-27');
const synced = new Date('2026-12-27T04:30:00Z');
const hourLater = new Date('2026-12-27T05:30:00Z');

describe('when attendance syncs', () => {
  it('sends one hour later on the same day', () => {
    expect(planOnSync(day, synced)).toEqual({ state: 'pending', sendAt: hourLater });
  });
  it('waits for the Admin on a later day', () => {
    expect(planOnSync(day, new Date('2026-12-27T18:15:00Z')).state).toBe('held');
  });
});

describe('when a child becomes absent', () => {
  it('keeps the original send time within the hour', () => {
    const now = new Date('2026-12-27T05:00:00Z');
    expect(planOnCorrectionToAbsent(day, synced, now, false)).toEqual({ state: 'pending', sendAt: hourLater });
  });
  it('sends at once later the same day', () => {
    const now = new Date('2026-12-27T07:00:00Z');
    expect(planOnCorrectionToAbsent(day, synced, now, false)).toEqual({ state: 'pending', sendAt: now });
  });
  it('waits on a later day unless the Admin chooses to send', () => {
    const now = new Date('2026-12-29T07:00:00Z');
    expect(planOnCorrectionToAbsent(day, synced, now, false).state).toBe('held');
    expect(planOnCorrectionToAbsent(day, synced, now, true).state).toBe('pending');
  });
});

it.each([
  ['pending', false, 'cancelNow'],
  ['pending', true, 'askResendToCancel'],
  ['held', false, 'cancelNow'],
  ['failed', true, 'cancelNow'],
  ['scheduled', true, 'askResendToCancel'],
  ['sent', true, 'sendCorrection'],
  ['unknown', true, 'reviewByHand'],
  ['cancelled', true, 'nothing'],
] as const)('a child marked present with a %s email (attempted %s) leads to %s', (state, attempted, step) => {
  expect(planOnCorrectionToPresent(state, attempted)).toBe(step);
});
