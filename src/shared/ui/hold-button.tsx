'use client';

import { cn } from 'cn';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Button } from './button';

const holdMs = 1500;

export function HoldButton({
  onHold,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, 'asChild' | 'onClick'> & { onHold: () => void }) {
  const [look, setLook] = useState<'' | 'holding' | 'is-done'>('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const finish = () => {
    setLook('is-done');
    timer.current = setTimeout(() => setLook(''), 1800);
    onHold();
  };
  const start = () => {
    if (look) return;
    setLook('holding');
    timer.current = setTimeout(finish, holdMs);
  };
  const stop = () => {
    if (look !== 'holding') return;
    clearTimeout(timer.current);
    setLook('');
  };
  const isPress = (key: string) => key === ' ' || key === 'Enter';

  return (
    <Button
      type="button"
      variant="secondary"
      className={cn('hold', look, className)}
      onPointerDown={(event) => event.button === 0 && start()}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (!isPress(event.key)) return;
        event.preventDefault();
        if (!event.repeat) start();
      }}
      onKeyUp={(event) => {
        if (!isPress(event.key)) return;
        event.preventDefault();
        stop();
      }}
      onClick={(event) => {
        if (event.detail === 0 && !look) finish();
      }}
      {...props}
    />
  );
}
