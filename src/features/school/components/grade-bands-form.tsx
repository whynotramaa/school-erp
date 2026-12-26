'use client';

import { useState } from 'react';
import { saveGradeBands } from '@/features/school/actions';
import type { GradeBand } from '@/features/school/tables';
import { useAction } from '@/shared/forms/use-action';
import { ActionButton } from '@/shared/ui/action-button';
import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardBody } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';

type Row = { key: number; grade: string; minimumPercent: string; point: string };

const columns = [
  { name: 'grade', label: 'Grade', mode: 'text' },
  { name: 'minimumPercent', label: 'From, %', mode: 'numeric' },
  { name: 'point', label: 'Grade point', mode: 'decimal' },
] as const;

export function GradeBandsForm({ bands }: { bands: readonly GradeBand[] }) {
  const { state, reply, send } = useAction(saveGradeBands);
  const [rows, setRows] = useState<Row[]>(() =>
    bands.map((band, key) => ({ key, grade: band.grade, minimumPercent: String(band.minimumPercent), point: String(band.point) })),
  );
  const change = (key: number, name: (typeof columns)[number]['name'], value: string) =>
    setRows(rows.map((row) => (row.key === key ? { ...row, [name]: value } : row)));
  const problem = Object.values(reply.fields)[0] ?? reply.message;
  return (
    <Card>
      <CardBody className="grid gap-4">
        <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2">
          {columns.map((column) => (
            <span key={column.name} className="text-sm text-muted-foreground">
              {column.label}
            </span>
          ))}
          <span />
          {rows.map((row, index) => (
            <div key={row.key} className="col-span-4 grid grid-cols-subgrid items-center">
              {columns.map((column) => (
                <Input
                  key={column.name}
                  aria-label={`${column.label}, row ${index + 1}`}
                  inputMode={column.mode}
                  value={row[column.name]}
                  onChange={(event) => change(row.key, column.name, event.target.value)}
                />
              ))}
              <Button variant="ghost" size="sm" onClick={() => setRows(rows.filter((other) => other.key !== row.key))}>
                Remove
              </Button>
            </div>
          ))}
        </div>
        <p className="text-muted-foreground">Anything below the lowest band is NG, with no grade point.</p>
        {problem && <Alert variant="problem" title={problem} />}
        <div className="flex flex-wrap gap-2">
          <ActionButton state={state} labels={{ idle: 'Save grades', busy: 'Saving', done: 'Saved' }} onClick={() => void send({ bands: rows })} />
          <Button
            variant="secondary"
            onClick={() => setRows([...rows, { key: Math.max(-1, ...rows.map((row) => row.key)) + 1, grade: '', minimumPercent: '', point: '' }])}
          >
            Add a band
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
