import { after } from 'next/server';
import type { ReactNode } from 'react';
import { sweepIfDue } from '@/features/notifications/service';
import { requireSignedIn } from '@/shared/access/session';
import { AppNav } from '@/shared/layout/app-nav';
import { DeviceSync } from '@/shared/offline/device-sync';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { actor, name } = await requireSignedIn();
  if (actor.role !== 'parent') after(sweepIfDue);
  return (
    <>
      <AppNav role={actor.role} />
      <DeviceSync identity={{ userId: actor.userId, name, role: actor.role }} />
      {children}
    </>
  );
}
