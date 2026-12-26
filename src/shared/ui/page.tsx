import { cn } from 'cn';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from './icon';
import { LinkPending } from './link-pending';

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cn('wrap pb-16', className)}>{children}</main>;
}

export function PageHeader({ title, note, actions, back, display = false }: { title: string; note?: string; actions?: ReactNode; back?: { href: string; label: string }; display?: boolean }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 py-6 md:py-8">
      <div>
        {back && (
          <Link href={back.href} className="back-link">
            <Icon name="back" size="sm" />
            {back.label}
            <LinkPending />
          </Link>
        )}
        <h1 className={cn('text-xl font-medium text-balance', display && 'md:text-2xl')}>{title}</h1>
        {note && <p className="mt-2 max-w-[56ch] text-pretty text-muted-foreground">{note}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Section({ title, note, action, children }: { title: string; note?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-4 border-t py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div>
          <h2 className="text-lg font-medium text-balance">{title}</h2>
          {note && <p className="mt-1 max-w-[56ch] text-pretty text-muted-foreground">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
