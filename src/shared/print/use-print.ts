'use client';

import type { DocumentProps } from '@react-pdf/renderer';
import { useState, type ReactElement } from 'react';
import { toast } from '@/shared/ui/toast';

export function usePrint() {
  const [busy, setBusy] = useState(false);

  const print = async (name: string, make: () => Promise<ReactElement<DocumentProps>>) => {
    const tab = window.open('', '_blank');
    setBusy(true);
    try {
      const [{ pdf }, page] = await Promise.all([import('@react-pdf/renderer'), make()]);
      const url = URL.createObjectURL(await pdf(page).toBlob());
      if (tab) {
        tab.location.href = url;
      } else {
        const link = Object.assign(document.createElement('a'), { href: url, download: `${name}.pdf` });
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 600_000);
    } catch {
      tab?.close();
      toast('The page could not be made', { type: 'error', description: 'Check your internet and try again.' });
    } finally {
      setBusy(false);
    }
  };

  return { busy, print };
}
