import Link from 'next/link';
import { Button } from '@/shared/ui/button';

export function Pager({ path, query, page, hasMore }: { path: string; query: Record<string, string>; page: number; hasMore: boolean }) {
  if (page === 1 && !hasMore) return null;
  const to = (target: number) => `${path}?${new URLSearchParams({ ...query, page: String(target) })}`;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-4">
      {page > 1 ? (
        <Button asChild variant="secondary">
          <Link href={to(page - 1)}>Previous</Link>
        </Button>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted-foreground tabular-nums">Page {page}</span>
      {hasMore ? (
        <Button asChild variant="secondary">
          <Link href={to(page + 1)}>Next</Link>
        </Button>
      ) : (
        <span />
      )}
    </nav>
  );
}
