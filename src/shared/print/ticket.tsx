import { cn } from 'cn';
import type { CSSProperties, ReactNode } from 'react';
import { monoFamily } from './mono';

const monoEverywhere = { '--f': monoFamily, '--font-separators': monoFamily, '--font-rupee': monoFamily, fontFamily: monoFamily } as CSSProperties;

export function Ticket({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <article style={monoEverywhere} className={cn('w-full rounded-xl border', wide ? 'max-w-[760px]' : 'max-w-[480px]')}>
      {children}
    </article>
  );
}

const hole = 'absolute top-1/2 h-4 w-2 -translate-y-1/2 border bg-background';

export function TicketPart({ children, first = false, flush = false }: { children: ReactNode; first?: boolean; flush?: boolean }) {
  return (
    <>
      {!first && (
        <div aria-hidden="true" className="relative h-4">
          <span className="absolute inset-x-4 top-1/2 h-1 -translate-y-1/2 bg-[radial-gradient(circle,var(--line2)_1.5px,transparent_1.75px)] bg-[length:8px_4px] bg-repeat-x" />
          <span className={cn(hole, '-left-px rounded-r-full border-l-0')} />
          <span className={cn(hole, '-right-px rounded-l-full border-r-0')} />
        </div>
      )}
      <section className={cn('py-3', flush ? 'px-[6px] [&_.tbl-wrap]:rounded-none [&_.tbl-wrap]:border-0 [&_td]:bg-transparent [&_th]:bg-transparent [&_tfoot]:bg-transparent [&_tfoot_tr]:bg-transparent' : 'px-5')}>{children}</section>
    </>
  );
}

export function TicketLines({ rows }: { rows: readonly { label: string; value: string; strong?: boolean }[] }) {
  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} className={cn('align-top', row.strong && 'font-medium')}>
            <td className="border-0 py-1 pr-4 pl-0">{row.label}</td>
            <td className="border-0 px-0 py-1 text-right break-words">{row.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
