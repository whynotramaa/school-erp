import type { ReactNode } from 'react';
import { BrandMark } from '@/shared/ui/brand-mark';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-[400px] content-center gap-6 px-4 py-12">
      <div className="flex items-center gap-3">
        <BrandMark />
        <p className="font-medium">Kyambridge Potential Pathsala</p>
      </div>
      {children}
    </main>
  );
}
