import { openDB, type DBSchema } from 'idb';
import type { Role } from '@/shared/access/actor';
import type { SyncState } from '@/shared/ui/sync-status';
import type { OfflineClasses, OfflineEntry, OfflineFamilies } from './types';

export type Identity = { userId: string; name: string; role: Role };

export type QueuedEntry = {
  id: string;
  entry: OfflineEntry;
  label: string;
  state: SyncState;
  delivered: boolean;
  retry: 'auto' | 'manual';
  message: string;
  reference: string | null;
};

type Snapshots = { identity: Identity; classes: OfflineClasses; families: OfflineFamilies };

interface DeviceSchema extends DBSchema {
  queue: { key: string; value: QueuedEntry };
  snapshots: { key: string; value: Snapshots[keyof Snapshots] };
}

const databaseName = 'kyambridge';

const open = () =>
  openDB<DeviceSchema>(databaseName, 1, {
    upgrade(database) {
      database.createObjectStore('queue', { keyPath: 'id' });
      database.createObjectStore('snapshots');
    },
  });

let connection: ReturnType<typeof open> | undefined;
const device = () => (connection ??= open());

export async function readSnapshot<Name extends keyof Snapshots>(name: Name): Promise<Snapshots[Name] | null> {
  const value = await (await device()).get('snapshots', name);
  return (value as Snapshots[Name] | undefined) ?? null;
}

export async function writeSnapshot<Name extends keyof Snapshots>(name: Name, value: Snapshots[Name]): Promise<void> {
  await (await device()).put('snapshots', value, name);
}

export async function removeSnapshots(): Promise<void> {
  await (await device()).clear('snapshots');
}

export async function readQueue(): Promise<QueuedEntry[]> {
  const entries = await (await device()).getAll('queue');
  return entries.toSorted((first, second) => first.entry.recordedAt.localeCompare(second.entry.recordedAt));
}

export async function putEntry(entry: QueuedEntry): Promise<void> {
  await (await device()).put('queue', entry, undefined);
}

export async function removeEntry(id: string): Promise<void> {
  await (await device()).delete('queue', id);
}

export async function clearDevice(): Promise<void> {
  const database = await device();
  const everything = database.transaction(['queue', 'snapshots'], 'readwrite');
  await Promise.all([everything.objectStore('queue').clear(), everything.objectStore('snapshots').clear(), everything.done]);
}
