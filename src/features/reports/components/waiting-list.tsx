import Link from 'next/link';
import { Card, CardBody, CardHeader } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';

export type WaitingItem = { count: number; label: string; href: string };

export function WaitingList({ title, items, empty }: { title: string; items: readonly WaitingItem[]; empty: string }) {
  const waiting = items.filter((item) => item.count > 0);
  return (
    <Card>
      <CardHeader title={title} />
      {waiting.length === 0 && <CardBody className="text-muted-foreground">{empty}</CardBody>}
      <ul className="divide-y">
        {waiting.map((item) => (
          <li key={item.label}>
            <Link href={item.href} className="flex min-h-12 items-center gap-3 px-inset py-2 transition-colors duration-150 hover:bg-muted focus-visible:-outline-offset-2">
              <span className="grid h-6 min-w-8 place-items-center rounded-sm bg-honey-wash px-2 text-sm font-medium tabular-nums">{item.count}</span>
              <span className="flex-1">{item.label}</span>
              <Icon name="next" size="sm" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
