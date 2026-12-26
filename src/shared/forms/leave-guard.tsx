'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent } from '@/shared/ui/dialog';

const inAppLink = (event: MouseEvent): string => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return '';
  const link = event.target instanceof Element ? event.target.closest('a') : null;
  if (!link || link.target || link.hasAttribute('download') || link.origin !== window.location.origin) return '';
  return link.href === window.location.href ? '' : link.href;
};

export function LeaveGuard({ active }: { active: boolean }) {
  const router = useRouter();
  const [target, setTarget] = useState('');

  useEffect(() => {
    if (!active) return;
    const hold = (event: MouseEvent) => {
      const href = inAppLink(event);
      if (!href) return;
      event.preventDefault();
      event.stopPropagation();
      setTarget(href);
    };
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    document.addEventListener('click', hold, true);
    window.addEventListener('beforeunload', warn);
    return () => {
      document.removeEventListener('click', hold, true);
      window.removeEventListener('beforeunload', warn);
    };
  }, [active]);

  return (
    <Dialog open={target !== ''} onOpenChange={() => setTarget('')}>
      <DialogContent
        title="Leave without saving?"
        description="What you typed on this page will be lost."
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => router.push(target)}>
              Leave
            </Button>
            <Button type="button" onClick={() => setTarget('')}>
              Keep editing
            </Button>
          </>
        }
      />
    </Dialog>
  );
}
