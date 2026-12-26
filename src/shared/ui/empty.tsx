import type { ReactNode } from 'react';

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty mx-auto py-8">
      <svg viewBox="0 0 120 80" aria-hidden="true">
        <rect x="8" y="22" width="40" height="36" rx="9" fill="var(--bg)" stroke="var(--line2)" strokeWidth="1.5" />
        <rect x="72" y="22" width="40" height="36" rx="9" fill="var(--bg)" stroke="var(--line2)" strokeWidth="1.5" />
        <path className="ln" d="M48 40h24" />
        <circle cx="28" cy="40" r="6" fill="var(--acc-soft)" stroke="var(--acc)" strokeWidth="1.5" />
        <path d="M88 40h8" stroke="var(--ink3)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <b>{title}</b>
      <p>{children}</p>
      {action}
    </div>
  );
}
