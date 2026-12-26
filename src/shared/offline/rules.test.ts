import { describe, expect, it } from 'vitest';
import { afterAnswer, mayDiscard, signOutCheck, type Answer } from './rules';
import type { QueuedEntry } from './store';

const queued = (kind: 'attendance' | 'payment', answer: Answer): QueuedEntry => ({
  id: 'entry',
  label: 'Entry',
  entry:
    kind === 'attendance'
      ? { v: 1, id: 'entry', userId: 'user', recordedAt: '2026-12-26T05:00:00.000Z', kind, payload: { sectionId: '', date: '', marks: [] } }
      : {
          v: 1,
          id: 'entry',
          userId: 'user',
          recordedAt: '2026-12-26T05:00:00.000Z',
          kind,
          payload: { familyId: '', studentIds: [], amount: 100, mode: 'cash', reference: '', splits: null },
        },
  ...afterAnswer(answer),
});

const result = (outcome: 'applied' | 'needsReview' | 'rejected'): Answer => ({
  kind: 'result',
  result: { outcome, message: 'Message', reference: null },
});

describe('entry states', () => {
  it.each([
    [{ kind: 'noAnswer' } as const, 'onDevice', false],
    [{ kind: 'signedOut' } as const, 'attention', false],
    [{ kind: 'refused', message: 'No' } as const, 'attention', false],
    [result('applied'), 'synced', true],
    [result('needsReview'), 'attention', true],
    [result('rejected'), 'attention', false],
  ])('%j becomes %s', (answer, state, delivered) => {
    expect(afterAnswer(answer)).toMatchObject({ state, delivered });
  });
});

describe('signing out', () => {
  it('is refused while any payment has not reached the server', () => {
    expect(signOutCheck([queued('attendance', result('applied')), queued('payment', { kind: 'noAnswer' })])).toBe('refuse');
    expect(signOutCheck([queued('payment', { kind: 'signedOut' })])).toBe('refuse');
  });

  it('warns about attendance that has not reached the server', () => {
    expect(signOutCheck([queued('attendance', { kind: 'noAnswer' })])).toBe('warn');
  });

  it('is allowed once everything is delivered, including entries waiting for review', () => {
    expect(signOutCheck([queued('payment', result('needsReview')), queued('attendance', result('applied'))])).toBe('clear');
  });
});

describe('discarding', () => {
  it('never drops a payment that has not reached the server', () => {
    expect(mayDiscard(queued('payment', { kind: 'refused', message: 'No' }))).toBe(false);
    expect(mayDiscard(queued('payment', result('needsReview')))).toBe(true);
  });

  it('drops attendance only after the server has refused it', () => {
    expect(mayDiscard(queued('attendance', { kind: 'noAnswer' }))).toBe(false);
    expect(mayDiscard(queued('attendance', result('rejected')))).toBe(true);
  });
});
