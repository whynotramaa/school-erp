'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Role } from '@/shared/access/actor';
import { useDevice } from '@/shared/offline/device';
import type { QueuedEntry } from '@/shared/offline/store';
import { NavBar } from '@/shared/ui/nav-bar';
import { SyncStatus, type SyncState } from '@/shared/ui/sync-status';
import { currentItem, navigation } from './navigation';

const urgency: readonly SyncState[] = ['attention', 'syncing', 'onDevice', 'synced'];

const worst = (queue: readonly QueuedEntry[]): SyncState | undefined =>
  urgency.find((state) => queue.some((item) => item.state === state));

function DeviceStatus() {
  const { queue } = useDevice();
  const state = worst(queue);
  if (!state) return null;
  const waiting = queue.filter((item) => item.state !== 'synced').length;
  return (
    <Link href="/me" aria-label={waiting > 0 ? `${waiting} entries are not finished` : 'Everything on this device is synced'} className="flex items-center gap-2">
      {waiting > 0 && <span className="text-sm font-medium tabular-nums">{waiting}</span>}
      <SyncStatus state={state} compact align="end" />
    </Link>
  );
}

export function AppNav({ role }: { role: Role }) {
  const items = navigation[role];
  return <NavBar items={items} current={currentItem(items, usePathname())} status={role === 'parent' ? null : <DeviceStatus />} />;
}
