import { cn } from 'cn';
import Link from 'next/link';
import type { ComponentProps } from 'react';
import { LinkPending } from '@/shared/ui/link-pending';

export function TextLink({ className, children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link className={cn('font-medium underline decoration-border underline-offset-4 hover:decoration-current', className)} {...props}>
      {children}
      <LinkPending />
    </Link>
  );
}
