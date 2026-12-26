import { Card } from '@/shared/ui/card';
import { Page } from '@/shared/ui/page';
import { Skeleton } from '@/shared/ui/skeleton';

const rows = ['w-1/2', 'w-1/3', 'w-2/5', 'w-1/2', 'w-1/4', 'w-1/3'];

export function PageLoading() {
  return (
    <Page className="page-loading">
      <p role="status" className="sr-only">
        Loading
      </p>
      <div className="grid gap-3 py-8">
        <Skeleton className="h-6 w-[200px]" />
        <Skeleton className="h-4 w-[280px]" />
      </div>
      <Card>
        <ul className="divide-y">
          {rows.map((width, index) => (
            <li key={index} className="flex min-h-12 items-center justify-between gap-4 px-inset">
              <Skeleton className={`h-4 ${width}`} />
              <Skeleton className="h-4 w-16" />
            </li>
          ))}
        </ul>
      </Card>
    </Page>
  );
}
