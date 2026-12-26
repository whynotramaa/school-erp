import { cn } from 'cn';
import type { ReactNode } from 'react';
import { Icon } from './icon';

const looks = {
  info: { icon: 'info', className: 'info' },
  waiting: { icon: 'attention', className: 'warn' },
  problem: { icon: 'failed', className: 'bad' },
} as const;

export function Alert({
  variant = 'info',
  title,
  children,
  className,
}: {
  variant?: keyof typeof looks;
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  const look = looks[variant];
  return (
    <div role={variant === 'problem' ? 'alert' : 'status'} className={cn('alert', look.className, className)}>
      <Icon name={look.icon} />
      <div className="flex-1">
        <b>{title}</b>
        {children && <div className="text-pretty text-muted-foreground">{children}</div>}
      </div>
    </div>
  );
}
