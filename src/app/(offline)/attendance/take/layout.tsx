import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Take attendance' };

export default function TakeAttendanceLayout({ children }: { children: ReactNode }) {
  return children;
}
