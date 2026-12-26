'use client';

import { useLinkStatus } from 'next/link';

export function LinkPending({ spin = false }: { spin?: boolean }) {
  const { pending } = useLinkStatus();
  return pending ? <span data-pending="" aria-hidden="true" className={spin ? 'spin' : 'hidden'} /> : null;
}
