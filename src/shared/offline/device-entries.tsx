'use client';

import { useState } from 'react';
import { formatInstant } from '@/shared/calendar';
import { ActionButton } from '@/shared/ui/action-button';
import { Button } from '@/shared/ui/button';
import { Card, CardHeader } from '@/shared/ui/card';
import { SyncStatus } from '@/shared/ui/sync-status';
import { discardEntry, syncNow, useDevice } from './device';
import { mayDiscard } from './rules';
import type { QueuedEntry } from './store';

function EntryRow({ item, isOwn, maySend }: { item: QueuedEntry; isOwn: boolean; maySend: boolean }) {
  return (
    <li className="grid gap-2 border-t px-inset py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">{item.label}</p>
          <p className="text-sm text-muted-foreground">
            {formatInstant(new Date(item.entry.recordedAt))}
            {!isOwn && ', saved by another person'}
          </p>
        </div>
        <SyncStatus state={item.state} />
      </div>
      {item.message && item.state === 'attention' && <p>{item.message}</p>}
      <div className="flex flex-wrap gap-2 empty:hidden">
        {!item.delivered && maySend && item.state !== 'syncing' && (
          <Button variant="secondary" size="sm" onClick={() => void syncNow(item.id)}>
            {isOwn ? 'Try again' : 'Send for them'}
          </Button>
        )}
        {mayDiscard(item) && (
          <Button variant="ghost" size="sm" onClick={() => void discardEntry(item.id)}>
            Remove from this device
          </Button>
        )}
      </div>
    </li>
  );
}

export function DeviceEntries({ kind }: { kind?: 'attendance' | 'payment' }) {
  const { identity, queue } = useDevice();
  const [busy, setBusy] = useState(false);
  const shown = queue.filter((item) => !kind || item.entry.kind === kind).toReversed();
  if (!identity || shown.length === 0) return null;
  return (
    <Card>
      <CardHeader
        title="On this device"
        note="Synced entries leave this list the next day."
        action={
          <ActionButton
            variant="secondary"
            state={busy ? 'busy' : 'idle'}
            labels={{ idle: 'Sync now', busy: 'Syncing', done: 'Synced' }}
            onClick={async () => {
              setBusy(true);
              await syncNow();
              setBusy(false);
            }}
          />
        }
      />
      <ul>
        {shown.map((item) => {
          const isOwn = item.entry.userId === identity.userId;
          return <EntryRow key={item.id} item={item} isOwn={isOwn} maySend={isOwn || identity.role === 'admin'} />;
        })}
      </ul>
    </Card>
  );
}
