import { cn } from 'cn';
import Link from 'next/link';
import { Fragment, type Key, type ReactNode } from 'react';
import { Icon } from '@/shared/ui/icon';
import { LinkPending } from '@/shared/ui/link-pending';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/shared/ui/table';

export type Column<Row> = {
  head: string;
  cell: (row: Row) => ReactNode;
  numeric?: boolean;
  wide?: boolean;
  actions?: boolean;
  total?: ReactNode;
  sort?: string;
};

export type TableSort = { path: string; query: Record<string, string>; value: string };

function SortLink({ head, by, sort }: { head: string; by: string; sort: TableSort }) {
  const active = sort.value === by || sort.value === `-${by}`;
  const query = Object.entries({ ...sort.query, sort: sort.value === by ? `-${by}` : by }).filter(([, value]) => value);
  return (
    <Link href={`${sort.path}?${new URLSearchParams(query)}`} scroll={false} className="sort-link" data-direction={active ? (sort.value === by ? 'up' : 'down') : undefined}>
      {head}
      <Icon name={active ? 'expand' : 'sort'} size="sm" />
      <LinkPending />
    </Link>
  );
}

const direction = (by: string | undefined, sort: TableSort | undefined) => {
  if (!by || !sort) return undefined;
  if (sort.value === by) return 'ascending' as const;
  return sort.value === `-${by}` ? ('descending' as const) : ('none' as const);
};

const longestUnbroken = 16;

const shownCell = (value: ReactNode): ReactNode => {
  if (value === 'None') return <span className="text-faint">None</span>;
  if (typeof value === 'string' && value.length <= longestUnbroken) return <span className="whitespace-nowrap">{value}</span>;
  return value;
};

const cellProps = <Row,>({ numeric = false, wide = false, actions = false }: Column<Row>, className?: string) => ({
  numeric: numeric || actions,
  className: cn(!numeric && !actions && 'whitespace-normal', (wide || actions) && 'hidden md:table-cell', className),
});

export function DataTable<Row>({
  rows,
  rowKey,
  columns,
  empty,
  sort,
  groupOf,
  groupHead,
}: {
  rows: readonly Row[];
  rowKey: (row: Row) => Key;
  columns: readonly Column<Row>[];
  empty: ReactNode;
  sort?: TableSort;
  groupOf?: (row: Row) => Key;
  groupHead?: (row: Row) => ReactNode;
}) {
  if (rows.length === 0) return <div className="p-inset text-muted-foreground">{empty}</div>;
  return (
    <Table>
      <TableHeader>
        <tr>
          {columns.map((column) => (
            <TableHead key={column.head} aria-sort={direction(column.sort, sort)} {...cellProps(column)}>
              {column.sort && sort ? <SortLink head={column.head} by={column.sort} sort={sort} /> : column.head}
            </TableHead>
          ))}
        </tr>
      </TableHeader>
      <TableBody>
        {rows.map((row, index) => {
          const previous = rows[index - 1];
          const startsGroup = groupOf && (previous === undefined || groupOf(previous) !== groupOf(row));
          const below = columns
            .filter((column) => column.actions && column.cell(row))
            .map((column) => <Fragment key={column.head}>{column.cell(row)}</Fragment>);
          return (
            <Fragment key={rowKey(row)}>
              {startsGroup && (
                <TableRow className="group-row">
                  <TableCell colSpan={columns.length} className="whitespace-normal">
                    {groupHead?.(row)}
                  </TableCell>
                </TableRow>
              )}
              <TableRow>
                {columns.map((column) => (
                  <TableCell key={column.head} {...cellProps(column, below.length > 0 ? 'max-md:border-b-0' : '')}>
                    {shownCell(column.cell(row))}
                  </TableCell>
                ))}
              </TableRow>
              {below.length > 0 && (
                <TableRow className="actions-row md:hidden">
                  <TableCell colSpan={columns.length} className="pt-0">
                    <div className="flex flex-wrap gap-2 [&>div]:justify-start">{below}</div>
                  </TableCell>
                </TableRow>
              )}
            </Fragment>
          );
        })}
      </TableBody>
      {columns.some((column) => column.total !== undefined) && (
        <TableFooter>
          <TableRow>
            {columns.map((column) => (
              <TableCell key={column.head} {...cellProps(column)}>
                {column.total}
              </TableCell>
            ))}
          </TableRow>
        </TableFooter>
      )}
    </Table>
  );
}
