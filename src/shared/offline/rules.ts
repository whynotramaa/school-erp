import type { QueuedEntry } from './store';
import type { SyncResult } from './types';

export type Answer = { kind: 'result'; result: SyncResult } | { kind: 'signedOut' } | { kind: 'refused'; message: string } | { kind: 'noAnswer' };

type Change = Pick<QueuedEntry, 'state' | 'delivered' | 'retry' | 'message' | 'reference'>;

const waiting: Change = { state: 'onDevice', delivered: false, retry: 'auto', message: '', reference: null };

export function afterAnswer(answer: Answer): Change {
  switch (answer.kind) {
    case 'noAnswer':
      return waiting;
    case 'signedOut':
      return { ...waiting, state: 'attention', message: 'Sign in again to send this.' };
    case 'refused':
      return { ...waiting, state: 'attention', retry: 'manual', message: answer.message };
    case 'result': {
      const { outcome, message, reference } = answer.result;
      if (outcome === 'applied') return { state: 'synced', delivered: true, retry: 'auto', message, reference };
      if (outcome === 'needsReview') return { state: 'attention', delivered: true, retry: 'auto', message, reference };
      return { ...waiting, state: 'attention', retry: 'manual', message };
    }
  }
}

export const mayDiscard = (item: QueuedEntry): boolean =>
  item.delivered || (item.entry.kind === 'attendance' && item.state === 'attention' && item.retry === 'manual');

export type SignOutCheck = 'clear' | 'warn' | 'refuse';

export function signOutCheck(queue: readonly QueuedEntry[]): SignOutCheck {
  const unsent = queue.filter((item) => !item.delivered);
  if (unsent.some((item) => item.entry.kind === 'payment')) return 'refuse';
  return unsent.length > 0 ? 'warn' : 'clear';
}
