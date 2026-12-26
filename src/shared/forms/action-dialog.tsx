'use client';

import { useState } from 'react';
import type { ComponentProps, ReactElement } from 'react';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/shared/ui/dialog';
import { Icon, type IconName } from '@/shared/ui/icon';
import { toast } from '@/shared/ui/toast';
import { ActionForm, type FormProps } from './action-form';

type ButtonProps = ComponentProps<typeof Button>;

export function ActionDialog({
  trigger,
  icon,
  variant = 'secondary',
  size = 'default',
  title,
  description,
  ...form
}: Omit<FormProps, 'onSaved' | 'beside'> & {
  trigger: string | ReactElement;
  icon?: IconName;
  variant?: NonNullable<ButtonProps['variant']>;
  size?: NonNullable<ButtonProps['size']>;
  title: string;
  description?: string;
}) {
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setDirty(false);
      }}
    >
      <DialogTrigger asChild>
        {typeof trigger === 'string' ? (
          <Button variant={variant} size={size} className={form.destructive || form.hold ? 'text-destructive' : undefined}>
            {icon && <Icon name={icon} size={size === 'sm' ? 'sm' : 'md'} />}
            {trigger}
          </Button>
        ) : (
          trigger
        )}
      </DialogTrigger>
      <DialogContent title={title} {...(description ? { description } : {})} onInteractOutside={(event) => dirty && event.preventDefault()}>
        <ActionForm
          {...form}
          onDirty={setDirty}
          onSaved={(followup) => {
            if (followup.credentials) return;
            setOpen(false);
            toast(followup.notice ?? 'Saved', { type: 'success' });
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
