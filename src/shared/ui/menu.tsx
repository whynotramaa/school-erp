'use client';

import { cn } from 'cn';
import { DropdownMenu } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';
import { Icon, type IconName } from './icon';

function Menu({ trigger, children }: { trigger: ReactNode; children: ReactNode }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content sideOffset={8} collisionPadding={8} align="end" className="pop">
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function MenuItem({ icon, danger = false, className, children, ...props }: ComponentProps<typeof DropdownMenu.Item> & { icon?: IconName; danger?: boolean }) {
  return (
    <DropdownMenu.Item className={cn(danger && 'danger', className)} {...props}>
      {icon && <Icon name={icon} />}
      {children}
    </DropdownMenu.Item>
  );
}

const MenuSeparator = DropdownMenu.Separator;

export { Menu, MenuItem, MenuSeparator };
