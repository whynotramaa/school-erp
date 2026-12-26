import { cn } from 'cn';
import type { ComponentProps } from 'react';

function Table(props: ComponentProps<'table'>) {
  return (
    <div data-slot="table-container" className="tbl-wrap">
      <table {...props} />
    </div>
  );
}

function TableHeader(props: ComponentProps<'thead'>) {
  return <thead {...props} />;
}

function TableBody(props: ComponentProps<'tbody'>) {
  return <tbody {...props} />;
}

function TableFooter({ className, ...props }: ComponentProps<'tfoot'>) {
  return <tfoot className={cn('border-t bg-muted font-medium', className)} {...props} />;
}

function TableRow(props: ComponentProps<'tr'>) {
  return <tr {...props} />;
}

function TableHead({ className, numeric = false, ...props }: ComponentProps<'th'> & { numeric?: boolean }) {
  return <th scope="col" className={cn(numeric && 'n', className)} {...props} />;
}

function TableCell({ className, numeric = false, ...props }: ComponentProps<'td'> & { numeric?: boolean }) {
  return <td className={cn(numeric && 'n', className)} {...props} />;
}

export { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow };
