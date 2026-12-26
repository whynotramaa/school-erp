'use client';

import type { ReactNode } from 'react';
import { roleCan, type Permission } from '@/shared/access/permissions';
import { AppNav } from '@/shared/layout/app-nav';
import { TextLink } from '@/shared/layout/text-link';
import { Alert } from '@/shared/ui/alert';
import { Page, PageHeader } from '@/shared/ui/page';
import { useDevice, type DeviceView } from './device';
import { DeviceSync } from './device-sync';
import type { Identity } from './store';

export function OfflineShell({
  permission,
  title,
  children,
}: {
  permission: Permission;
  title: string;
  children: (device: DeviceView & { identity: Identity }) => ReactNode;
}) {
  const device = useDevice();
  const { identity } = device;
  const allowed = identity && roleCan(identity.role, permission);
  return (
    <>
      {identity && <AppNav role={identity.role} />}
      <DeviceSync />
      {allowed ? (
        children({ ...device, identity })
      ) : (
        <Page>
          <PageHeader title={title} />
          {device.ready && (
            <Alert variant="waiting" title={identity ? 'Your account cannot use this page' : 'This device is not set up yet'}>
              {identity ? (
                <TextLink href="/">Go to Home</TextLink>
              ) : (
                <>
                  <TextLink href="/">Sign in with internet once</TextLink>. After that, this page works without internet.
                </>
              )}
            </Alert>
          )}
        </Page>
      )}
    </>
  );
}
