'use client';

import { cn } from 'cn';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { useRef, type ComponentProps, type PointerEvent, type ReactNode } from 'react';
import { Button } from './button';
import { Icon, type IconName } from './icon';

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

const shapes = { center: 'modal', right: 'drawer', bottom: 'sheet' };

function Grab({ onClose }: { onClose: () => void }) {
  const drag = useRef<{ y: number; at: number; by: number } | null>(null);
  const move = (event: PointerEvent<HTMLElement>, by: number | null) => {
    const sheet = event.currentTarget.parentElement;
    if (!sheet) return;
    sheet.style.transition = by === null ? '' : 'none';
    sheet.style.transform = by === null ? '' : `translateY(${by < 0 ? -Math.sqrt(-by) * 2 : by}px)`;
  };
  const release = (event: PointerEvent<HTMLElement>) => {
    const pull = drag.current;
    if (!pull) return;
    drag.current = null;
    if (event.type === 'pointerup' && (pull.by > 120 || pull.by / (event.timeStamp - pull.at) > 0.5)) onClose();
    else move(event, null);
  };
  return (
    <div
      aria-hidden="true"
      className="grab"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { y: event.clientY, at: event.timeStamp, by: 0 };
      }}
      onPointerMove={(event) => {
        if (!drag.current) return;
        drag.current.by = event.clientY - drag.current.y;
        move(event, drag.current.by);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    />
  );
}

function DialogContent({
  title,
  description,
  footer,
  side = 'center',
  icon,
  tone = 'info',
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof DialogPrimitive.Content>, 'title'> & {
  title: string;
  description?: string;
  footer?: ReactNode;
  side?: keyof typeof shapes;
  icon?: IconName;
  tone?: 'info' | 'bad';
}) {
  const close = useRef<HTMLButtonElement>(null);
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="scrim" />
      <DialogPrimitive.Content
        {...(description ? {} : { 'aria-describedby': undefined })}
        className={cn('over', shapes[side], className)}
        {...props}
      >
        {side === 'bottom' && <Grab onClose={() => close.current?.click()} />}
        {icon && (
          <div className={cn('ic-hero', tone)}>
            <Icon name={icon} />
          </div>
        )}
        <DialogPrimitive.Title className={cn(!description && 'mb-4')}>{title}</DialogPrimitive.Title>
        {description && <DialogPrimitive.Description className="about">{description}</DialogPrimitive.Description>}
        {children}
        {footer && <div className="ft">{footer}</div>}
        <DialogPrimitive.Close asChild>
          <Button ref={close} variant="ghost" size="icon-sm" className="xbtn" aria-label="Close">
            <Icon name="close" />
          </Button>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export { Dialog, DialogClose, DialogContent, DialogTrigger };
