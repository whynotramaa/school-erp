import { cn } from 'cn';
import type { ComponentProps, ReactNode } from 'react';

const glyphs = {
  neutral: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path className="cut" d="M8 12h8" />
    </>
  ),
  done: (
    <>
      <path d="M8.71 4.05A3.9 3.9 0 0 1 15.29 4.05A3.9 3.9 0 0 1 19.95 8.71A3.9 3.9 0 0 1 19.95 15.29A3.9 3.9 0 0 1 15.29 19.95A3.9 3.9 0 0 1 8.71 19.95A3.9 3.9 0 0 1 4.05 15.29A3.9 3.9 0 0 1 4.05 8.71A3.9 3.9 0 0 1 8.71 4.05z" />
      <path className="cut" d="M8.3 12.4l2.6 2.5 4.8-5.2" />
    </>
  ),
  waiting: (
    <>
      <circle cx="12" cy="13.5" r="8.5" />
      <path className="line" d="M9.5 2h5M19.2 5.4l1.3 1.3" />
      <path className="cut" d="M12 13.5l3.2-3.2" />
    </>
  ),
  problem: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path className="cut" d="M12 7v5.5M12 16.8h.01" />
    </>
  ),
  queued: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path className="cut" d="M12 7v5.5l2.6 2" />
    </>
  ),
  scheduled: (
    <>
      <path fillRule="evenodd" d="M7 3.5h10a5 5 0 0 1 5 5V17a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V8.5a5 5 0 0 1 5-5zM4.2 10v7A2.8 2.8 0 0 0 7 19.8h10a2.8 2.8 0 0 0 2.8-2.8v-7z" />
      <path className="line" d="M7.5 2v2M16.5 2v2M8.8 13.2l1.4-.9v5M13 12.3h3.2l-1.9 5" strokeWidth="1.8" />
    </>
  ),
  progress: (
    <>
      <circle className="line" cx="12" cy="12" r="9.3" />
      <path d="M12 12V6.2A5.8 5.8 0 1 1 6.98 14.9z" />
    </>
  ),
  priority: (
    <path d="M11.5 1.5C16.5 4.5 20.5 9 20.5 14.3c0 4.5-3.3 7.4-6.2 8.2 1.4-2.6.6-5.6-2.3-8-2.9 2.4-3.7 5.4-2.3 8-2.9-.8-6.2-3.7-6.2-8.2 0-3 1.5-5.1 3.1-6.8.5 1.2 1.2 1.9 2.2 2.3-.2-2.9.6-6 2.7-8.3z" />
  ),
  paused: (
    <>
      <path d="M8.2 2h7.6L22 8.2v7.6L15.8 22H8.2L2 15.8V8.2z" />
      <path className="cut" d="M9.7 8.8v6.4M14.3 8.8v6.4" />
    </>
  ),
  reviewing: (
    <>
      <rect x="2.5" y="2" width="17" height="20" rx="4.5" />
      <path className="cut" d="M7 7.5h8M7 12h3" />
      <circle className="hole" cx="16.5" cy="16.5" r="6.5" />
      <path className="line" d="M12.9 16.5a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0M19.3 19.3l2.5 2.5" />
    </>
  ),
  draft: (
    <>
      <path className="line" d="M15.8 3.8l4.4 4.4L8.8 19.6 3.6 20.4l.8-5.2z" />
      <path d="M15.8 3.8l4.4 4.4L8.8 19.6 3.6 20.4l.8-5.2z" />
      <path className="cut" d="M12.9 6.9l4.2 4.2" strokeWidth="1.7" />
    </>
  ),
  missing: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path className="cut" d="M9.3 9.4a2.8 2.8 0 1 1 4.2 2.4c-1 .6-1.5 1.1-1.5 2M12 17.3h.01" />
    </>
  ),
  invited: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="4.5" />
      <path className="cut" d="M6.5 9l5.5 4 5.5-4" />
    </>
  ),
  sent: (
    <>
      <path className="line" d="M20.5 3.5L3.5 9.8l7 3.7 3.7 7z" />
      <path d="M20.5 3.5L3.5 9.8l7 3.7 3.7 7z" />
      <path className="cut" d="M10.8 13.2l4-4" strokeWidth="1.7" />
    </>
  ),
  cancelled: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path className="cut" d="M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4" />
    </>
  ),
  reversed: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path className="cut" d="M9.6 7.2L7.1 9.7l2.5 2.5M7.3 9.7h6a2.9 2.9 0 0 1 0 5.8H11" />
    </>
  ),
  graduated: (
    <>
      <path d="M12 3.5L23.5 9.5 12 15.5.5 9.5z" />
      <path d="M5 13.8v3.7c3.8 3.3 10.2 3.3 14 0v-3.7l-7 3.7z" />
    </>
  ),
  locked: (
    <>
      <rect x="4" y="10" width="16" height="12" rx="4" />
      <path className="line" d="M8 10V7a4 4 0 0 1 8 0v3" />
      <path className="cut" d="M12 14.5v3" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type BadgeVariant = keyof typeof glyphs;

const tones: Record<BadgeVariant, string> = {
  neutral: 'grey',
  reversed: 'grey',
  done: 'teal',
  sent: 'teal',
  waiting: 'magenta',
  queued: 'violet',
  graduated: 'violet',
  scheduled: 'blue',
  invited: 'blue',
  progress: 'orange',
  missing: 'orange',
  draft: 'gold',
  paused: 'gold',
  reviewing: 'cyan',
  problem: 'red',
  cancelled: 'red',
  locked: 'red',
  priority: 'red',
};

function Badge({
  className,
  variant = 'neutral',
  live = false,
  children,
  ...props
}: ComponentProps<'span'> & { variant?: BadgeVariant; live?: boolean }) {
  return (
    <span data-slot="badge" className={cn('badge', tones[variant], live && 'live', className)} {...props}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {glyphs[variant]}
      </svg>
      <span>{children}</span>
    </span>
  );
}

export { Badge };
