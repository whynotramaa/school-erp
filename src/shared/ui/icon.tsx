import { cn } from 'cn';
import type { ReactNode } from 'react';

const duo = { fill: 'var(--duo, none)' };
const solid = { fill: 'currentColor' };

const icons = {
  home: (
    <>
      <path d="M4 10.5L12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" style={duo} />
    </>
  ),
  students: (
    <>
      <circle cx="9" cy="9" r="3.2" />
      <path d="M3.5 19c1-3 3-4.5 5.5-4.5s4.5 1.5 5.5 4.5M15 5.9a3.2 3.2 0 0 1 0 6.2M17 14.8c1.7.5 2.9 1.9 3.5 4.2" />
    </>
  ),
  classes: (
    <>
      <path d="M12 4l8.5 4.5L12 13 3.5 8.5z" style={duo} />
      <path d="M3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5" />
    </>
  ),
  attendance: (
    <>
      <rect x="5" y="5" width="14" height="15.5" rx="2.5" style={duo} />
      <path d="M9 5V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V5M9 13l2 2 4-4" />
    </>
  ),
  fees: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" style={duo} />
      <path d="M3 10h18M7 15h3" />
    </>
  ),
  invoices: (
    <>
      <path d="M6 4.5a1 1 0 0 1 1-1h6.5L18 8v11.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z" style={duo} />
      <path d="M13.5 3.5V8H18M9 12.5h6M9 16h4" />
    </>
  ),
  expenses: (
    <>
      <path d="M4 10h16l-1.6 8.3a1.5 1.5 0 0 1-1.5 1.2H7.1a1.5 1.5 0 0 1-1.5-1.2z" style={duo} />
      <path d="M8 10l3-5.5M16 10l-3-5.5M10 13.5v2.5M14 13.5v2.5" />
    </>
  ),
  payroll: (
    <>
      <rect x="3" y="6.5" width="18" height="11" rx="2.5" style={duo} />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6.5 12h.01M17.5 12h.01" />
    </>
  ),
  staff: (
    <>
      <rect x="4" y="5.5" width="16" height="14" rx="2.5" style={duo} />
      <circle cx="9.5" cy="11" r="1.8" />
      <path d="M6.8 16c.5-1.5 1.5-2.2 2.7-2.2s2.2.7 2.7 2.2M15 10.5h2M15 14h2M10 5.5V3.5h4v2" />
    </>
  ),
  exams: (
    <>
      <path d="M5 5.5a2 2 0 0 1 2-2h12v14H6.5A1.5 1.5 0 0 0 5 19z" style={duo} />
      <path d="M5 19a1.5 1.5 0 0 0 1.5 1.5H19v-3M9 7.5h6" />
    </>
  ),
  reports: (
    <>
      <path d="M4 19.5h16M7 16v-3.5M11 16V8M15 16v-5.5M19 16V5" />
    </>
  ),
  emails: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" style={duo} />
      <path d="M4.5 7l7.5 6 7.5-6" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
      <rect x="7.5" y="13" width="3" height="3" rx=".6" style={duo} />
    </>
  ),
  audit: (
    <>
      <path d="M4 6h16M4 11h5M4 16h4" />
      <circle cx="15.5" cy="15.5" r="4.5" style={duo} />
      <path d="M15.5 13.3v2.4l1.5 1" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9M17.5 7H20M4 17h3M11.5 17H20" />
      <circle cx="15" cy="7" r="2.2" style={duo} />
      <circle cx="9.2" cy="17" r="2.2" style={duo} />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.3-4.3" />
    </>
  ),
  filter: (
    <>
      <path d="M4 6h16M7 12h10M10 18h4" />
    </>
  ),
  sort: (
    <>
      <path d="M8 19V5M4.5 8.5L8 5l3.5 3.5M16 5v14M12.5 15.5L16 19l3.5-3.5" />
    </>
  ),
  add: (
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ),
  edit: (
    <>
      <path d="M15 5l4 4L9 19H5v-4z" style={duo} />
      <path d="M13 7l4 4" />
    </>
  ),
  remove: (
    <>
      <path d="M4.5 7h15M9.5 7V5h5v2" />
      <path d="M6.5 7l.8 11.2a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8L17.5 7" style={duo} />
    </>
  ),
  reverse: (
    <>
      <path d="M9 5.5L4.5 10 9 14.5M4.5 10H14a4.8 4.8 0 0 1 0 9.5h-3" />
    </>
  ),
  approve: (
    <>
      <path d="M12 3.5l7 2.8v5.2c0 4.3-2.9 7.6-7 9-4.1-1.4-7-4.7-7-9V6.3z" style={duo} />
      <path d="M9 12l2.2 2.2L15.5 10" />
    </>
  ),
  promote: (
    <>
      <path d="M7 17L17 7M9 7h8v8" />
    </>
  ),
  print: (
    <>
      <path d="M7 8.5V4h10v4.5M7 16.5H6a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-1" />
      <rect x="7" y="13.5" width="10" height="6.5" rx="1" style={duo} />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15.5V4.5M7 9l5-5 5 5M5 19.5h14" />
    </>
  ),
  attach: (
    <>
      <path d="M19 11.5l-7.3 7.3a4.5 4.5 0 0 1-6.4-6.4l7.6-7.6a3 3 0 0 1 4.3 4.3l-7.5 7.4a1.5 1.5 0 0 1-2.1-2.1l6.8-6.8" />
    </>
  ),
  scan: (
    <>
      <rect x="4" y="4" width="6" height="6" rx="1.2" style={duo} />
      <rect x="14" y="4" width="6" height="6" rx="1.2" />
      <rect x="4" y="14" width="6" height="6" rx="1.2" />
      <path d="M14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM14 20h1M20 14v1" />
    </>
  ),
  link: (
    <>
      <path d="M10.2 13.8a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1.1 1.1" />
      <path d="M13.8 10.2a4 4 0 0 0-5.6 0l-3 3a4 4 0 0 0 5.6 5.6l1.1-1.1" />
    </>
  ),
  invite: (
    <>
      <circle cx="10" cy="8.5" r="3.5" style={duo} />
      <path d="M3.5 19.5c1.1-3.3 3.5-5 6.5-5s5.4 1.7 6.5 5M18.5 8v5M16 10.5h5" />
    </>
  ),
  send: (
    <>
      <path d="M20 4L10.5 13.5M20 4l-6 16-3.5-6.5L4 10z" style={duo} />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5" style={duo} />
      <path d="M15.5 8.5V6.5A2.5 2.5 0 0 0 13 4H6.5A2.5 2.5 0 0 0 4 6.5V13a2.5 2.5 0 0 0 2.5 2.5h2" />
    </>
  ),
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.3" style={solid} />
      <circle cx="12" cy="12" r="1.3" style={solid} />
      <circle cx="18.5" cy="12" r="1.3" style={solid} />
    </>
  ),
  show: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" style={duo} />
    </>
  ),
  hide: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <path d="M4 4l16 16" />
    </>
  ),
  back: (
    <>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </>
  ),
  next: (
    <>
      <path d="M9.5 6l6 6-6 6" />
    </>
  ),
  expand: (
    <>
      <path d="M6 9.5l6 6 6-6" />
    </>
  ),
  close: (
    <>
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
    </>
  ),
  signOut: (
    <>
      <path d="M14 4.5H6.5A1.5 1.5 0 0 0 5 6v12a1.5 1.5 0 0 0 1.5 1.5H14M10 12h10M16.5 8.5L20 12l-3.5 3.5" />
    </>
  ),
  check: (
    <>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </>
  ),
  synced: (
    <>
      <circle cx="12" cy="12" r="9" style={duo} />
      <path d="M8 12.3l2.8 2.8L16.2 9.6" />
    </>
  ),
  syncing: (
    <>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M19.5 4.5v4h-4" />
    </>
  ),
  onDevice: (
    <>
      <rect x="7" y="3" width="10" height="18" rx="2.5" style={duo} />
      <path d="M11 17.8h2" />
    </>
  ),
  waiting: (
    <>
      <circle cx="12" cy="12" r="8.5" style={duo} />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  attention: (
    <>
      <path d="M12 4l9 15.5H3z" style={duo} />
      <path d="M12 10v4" />
      <circle cx="12" cy="16.8" r=".9" style={solid} />
    </>
  ),
  failed: (
    <>
      <circle cx="12" cy="12" r="9" style={duo} />
      <path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" style={duo} />
      <path d="M12 11v5.5" />
      <circle cx="12" cy="8" r=".9" style={solid} />
    </>
  ),
  notice: (
    <>
      <path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2h-15z" style={duo} />
      <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  account: (
    <>
      <circle cx="12" cy="12" r="9" style={duo} />
      <circle cx="12" cy="10" r="2.8" />
      <path d="M6.8 18.6c.9-2.3 2.8-3.6 5.2-3.6s4.3 1.3 5.2 3.6" />
    </>
  ),
  locked: (
    <>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" style={duo} />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </>
  ),
  menu: (
    <>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </>
  ),
  sidebar: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="3" style={duo} />
      <path d="M9.5 5v14" />
    </>
  ),
  lightMode: (
    <>
      <circle cx="12" cy="12" r="4" style={duo} />
      <path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1" />
    </>
  ),
  darkMode: (
    <>
      <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" style={duo} />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof icons;

export const iconNames = Object.keys(icons) as IconName[];

const sizes = { sm: 15, md: 18, lg: 22 };

export function Icon({ name, size, className }: { name: IconName; size?: keyof typeof sizes; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('i', className)} style={size && { width: sizes[size], height: sizes[size] }}>
      {icons[name]}
    </svg>
  );
}
