import { cn } from 'cn';
import type { ComponentProps, ReactNode } from 'react';

function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="card" className={cn('panel', className)} {...props} />;
}

function CardHeader({ title, note, action, className }: { title: string; note?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div data-slot="card-header" className={cn('lab', className)}>
      <div>
        <h3>{title}</h3>
        {note && <p>{note}</p>}
      </div>
      {action}
    </div>
  );
}

function CardBody({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="card-body" className={cn('p-inset', className)} {...props} />;
}

export { Card, CardBody, CardHeader };
