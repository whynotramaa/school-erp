'use client';

import { useEffect } from 'react';
import { useDevice, prepareDevice, syncNow } from './device';
import type { Identity } from './store';

const retryEvery = 30_000;

export function DeviceSync({ identity }: { identity?: Identity }) {
  const { queue } = useDevice();
  const hasWaiting = queue.some((item) => !item.delivered && item.retry === 'auto');
  const { userId, name, role } = identity ?? {};

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
    }
    void navigator.storage?.persist?.();
  }, []);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'hidden') return;
      if (userId && name && role) void prepareDevice({ userId, name, role });
      else void syncNow();
    };
    refresh();
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [userId, name, role]);

  useEffect(() => {
    if (!hasWaiting) return;
    const timer = setInterval(() => void syncNow(), retryEvery);
    return () => clearInterval(timer);
  }, [hasWaiting]);

  return null;
}
