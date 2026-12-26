'use client';

import { CollectFees } from '@/features/fees/components/collect-fees';
import { OfflineShell } from '@/shared/offline/offline-shell';

export default function CollectFeesPage() {
  return (
    <OfflineShell permission="fees.collect" title="Collect fees">
      {(device) => <CollectFees {...device} />}
    </OfflineShell>
  );
}
