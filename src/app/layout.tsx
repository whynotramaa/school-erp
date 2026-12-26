import './globals.css';
import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { Toaster } from '@/shared/ui/toast';
import { TooltipLayer } from '@/shared/ui/tooltip-layer';

const haffer = localFont({
  src: [
    { path: '../shared/ui/fonts/haffer-400.ttf', weight: '400' },
    { path: '../shared/ui/fonts/haffer-500.ttf', weight: '500 700' },
  ],
  variable: '--font-haffer',
  declarations: [
    { prop: 'ascent-override', value: '90.4%' },
    { prop: 'descent-override', value: '19%' },
    { prop: 'line-gap-override', value: '0%' },
  ],
});

const hafferSeparators = localFont({
  src: '../shared/ui/fonts/haffer-500.ttf',
  variable: '--font-separators',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'unicode-range', value: 'U+2C, U+2E' },
    { prop: 'ascent-override', value: '90.4%' },
    { prop: 'descent-override', value: '19%' },
    { prop: 'line-gap-override', value: '0%' },
  ],
});

const hafferRupee = localFont({
  src: '../shared/ui/fonts/haffer-400.ttf',
  weight: '400 700',
  variable: '--font-rupee',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'unicode-range', value: 'U+20B9' },
    { prop: 'ascent-override', value: '90.4%' },
    { prop: 'descent-override', value: '19%' },
    { prop: 'line-gap-override', value: '0%' },
  ],
});

export const metadata: Metadata = { title: { default: 'Kyambridge', template: '%s, Kyambridge' } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${haffer.variable} ${hafferSeparators.variable} ${hafferRupee.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{const d=document.documentElement.dataset;d.nav=localStorage.getItem('nav')||'open';d.theme=localStorage.getItem('theme')||'light'}catch{}" }} />
      </head>
      <body>
        {children}
        <Toaster />
        <TooltipLayer />
      </body>
    </html>
  );
}
