'use client';

import { useSyncExternalStore } from 'react';
import { roleCan } from '@/shared/access/permissions';
import { today, dateOf } from '@/shared/calendar';
import { afterAnswer, type Answer } from './rules';
import {
  putEntry,
  readQueue,
  readSnapshot,
  removeEntry,
  removeSnapshots,
  writeSnapshot,
  type Identity,
  type QueuedEntry,
} from './store';
import type { OfflineClasses, OfflineEntry, OfflineFamilies, SyncResult } from './types';

export type DeviceView = {
  ready: boolean;
  identity: Identity | null;
  queue: readonly QueuedEntry[];
  classes: OfflineClasses | null;
  families: OfflineFamilies | null;
};

const empty: DeviceView = { ready: false, identity: null, queue: [], classes: null, families: null };
let view = empty;
const listeners = new Set<() => void>();
let channel: BroadcastChannel | undefined;

async function reload(): Promise<void> {
  const [identity, queue, classes, families] = await Promise.all([
    readSnapshot('identity'),
    readQueue(),
    readSnapshot('classes'),
    readSnapshot('families'),
  ]);
  view = { ready: true, identity, queue, classes, families };
  listeners.forEach((listener) => listener());
}

async function changed(): Promise<void> {
  channel?.postMessage('changed');
  await reload();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) {
    channel = new BroadcastChannel('kyambridge-device');
    channel.onmessage = () => void reload();
    void reload();
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    channel?.close();
    channel = undefined;
  };
}

export const useDevice = (): DeviceView =>
  useSyncExternalStore(
    subscribe,
    () => view,
    () => empty,
  );

async function post(entry: OfflineEntry): Promise<Answer> {
  try {
    const response = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(entry),
      signal: AbortSignal.timeout(30_000),
    });
    if (response.status === 401) return { kind: 'signedOut' };
    if (response.status >= 500 || response.status === 429) return { kind: 'noAnswer' };
    const body: unknown = await response.json();
    return response.ok ? { kind: 'result', result: body as SyncResult } : { kind: 'refused', message: (body as { message: string }).message };
  } catch {
    return { kind: 'noAnswer' };
  }
}

async function send(item: QueuedEntry): Promise<Answer> {
  await putEntry({ ...item, state: 'syncing' });
  await changed();
  const answer = await post(item.entry);
  await putEntry({ ...item, ...afterAnswer(answer) });
  await changed();
  return answer;
}

const freshFor = 5 * 60_000;

async function dropFinishedDays(queue: readonly QueuedEntry[]): Promise<void> {
  const old = queue.filter((item) => item.state === 'synced' && dateOf(new Date(item.entry.recordedAt)) < today());
  for (const item of old) await removeEntry(item.id);
}

async function sendWaiting(only?: string): Promise<void> {
  const [identity, queue] = await Promise.all([readSnapshot('identity'), readQueue()]);
  if (!identity) return;
  await dropFinishedDays(queue);
  const waiting = queue.filter((item) =>
    only ? item.id === only && !item.delivered : !item.delivered && item.retry === 'auto' && item.entry.userId === identity.userId,
  );
  for (const item of waiting) {
    const answer = await send(item);
    if (answer.kind === 'noAnswer' || answer.kind === 'signedOut') break;
  }
  await loadDeviceData(identity, waiting.length > 0 ? 0 : freshFor);
  await changed();
}

export async function syncNow(only?: string): Promise<void> {
  await navigator.locks.request('kyambridge-sync', () => sendWaiting(only));
}

async function download<Data extends { userId: string; loadedAt: string }>(
  name: 'classes' | 'families',
  identity: Identity,
  olderThan: number,
  write: (data: Data) => Promise<void>,
): Promise<void> {
  const current = await readSnapshot(name);
  if (current?.userId === identity.userId && Date.now() - Date.parse(current.loadedAt) < olderThan) return;
  try {
    const response = await fetch(`/api/offline/${name}`, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) return;
    const data = (await response.json()) as Data;
    if (data.userId === identity.userId) await write(data);
  } catch {
    return;
  }
}

async function loadDeviceData(identity: Identity, olderThan: number): Promise<void> {
  await Promise.all([
    roleCan(identity.role, 'attendance.take') &&
      download<OfflineClasses>('classes', identity, olderThan, (data) => writeSnapshot('classes', data)),
    roleCan(identity.role, 'fees.collect') &&
      download<OfflineFamilies>('families', identity, olderThan, (data) => writeSnapshot('families', data)),
  ]);
}

export async function prepareDevice(identity: Identity): Promise<void> {
  const previous = await readSnapshot('identity');
  if (previous && previous.userId !== identity.userId) await removeSnapshots();
  await writeSnapshot('identity', identity);
  await changed();
  await syncNow();
}

type NewEntry = Pick<Extract<OfflineEntry, { kind: 'attendance' }>, 'kind' | 'payload'> | Pick<Extract<OfflineEntry, { kind: 'payment' }>, 'kind' | 'payload'>;

export async function saveEntry(userId: string, label: string, body: NewEntry): Promise<string> {
  const id = crypto.randomUUID();
  const entry: OfflineEntry = { v: 1, id, userId, recordedAt: new Date().toISOString(), ...body };
  await putEntry({ id, entry, label, state: 'onDevice', delivered: false, retry: 'auto', message: '', reference: null });
  await changed();
  void syncNow();
  return id;
}

export async function discardEntry(id: string): Promise<void> {
  await removeEntry(id);
  await changed();
}
