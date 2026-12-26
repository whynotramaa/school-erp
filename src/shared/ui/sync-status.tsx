import { cn } from 'cn';
import { Badge } from './badge';
import { Swap } from './swap';

export type SyncState = 'onDevice' | 'syncing' | 'synced' | 'attention';

const looks = {
  onDevice: { variant: 'queued', label: 'Saved on this device' },
  syncing: { variant: 'progress', label: 'Syncing' },
  synced: { variant: 'done', label: 'Synced' },
  attention: { variant: 'problem', label: 'Needs attention' },
} as const;

export function SyncStatus({ state, compact = false, align = 'end' }: { state: SyncState; compact?: boolean; align?: 'start' | 'end' }) {
  const face = (name: SyncState) => (
    <Badge variant={looks[name].variant} live={name === 'syncing' && state === 'syncing'} className={cn(compact && 'compact')}>
      <span className={cn(compact && 'max-md:sr-only')}>{looks[name].label}</span>
    </Badge>
  );
  return (
    <span role="status" className="inline-flex">
      <Swap
        align={align}
        active={state}
        items={{ onDevice: face('onDevice'), syncing: face('syncing'), synced: face('synced'), attention: face('attention') }}
      />
    </span>
  );
}
