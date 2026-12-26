'use client';

import { useState } from 'react';
import type { FormAction, ActionResult } from '@/shared/access/action';
import { callAction, useAction } from '@/shared/forms/use-action';
import { DataTable } from '@/shared/layout/data-table';
import { ActionButton } from '@/shared/ui/action-button';
import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardBody, CardHeader } from '@/shared/ui/card';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { readSheet, writeSheet, type SheetRow } from '.';

export type RowCheck = { row: number; name: string; status: 'ready' | 'duplicate' | 'error'; message: string };

type Preview = (raw: unknown) => Promise<ActionResult<RowCheck[]>>;

const looks = {
  ready: { variant: 'done', label: 'Ready' },
  duplicate: { variant: 'reviewing', label: 'Likely duplicate' },
  error: { variant: 'problem', label: 'Error' },
} as const;

const countOf = (checks: readonly RowCheck[], status: RowCheck['status']) => checks.filter((check) => check.status === status).length;

export function SheetImport({
  columns,
  templateName,
  save,
  preview,
  submit,
}: {
  columns: readonly string[];
  templateName: string;
  save: FormAction;
  preview?: Preview;
  submit: string;
}) {
  const { state, reply, send, clear } = useAction(save);
  const [rows, setRows] = useState<SheetRow[]>([]);
  const [checks, setChecks] = useState<RowCheck[]>([]);
  const [problem, setProblem] = useState('');
  const errors = countOf(checks, 'error');
  const ready = preview ? countOf(checks, 'ready') : rows.length;

  const choose = async (file: File | undefined) => {
    clear();
    setRows([]);
    setChecks([]);
    setProblem('');
    if (!file) return;
    try {
      const found = await readSheet(file);
      const missing = columns.filter((column) => !(column in (found[0] ?? {})));
      if (found.length === 0) return setProblem('The first sheet has no rows.');
      if (missing.length > 0) return setProblem(`These columns are missing: ${missing.join(', ')}.`);
      if (preview) {
        const result = await callAction(() => preview({ rows: found }));
        if (!result.ok) return setProblem(result.message);
        setChecks(result.data);
      }
      setRows(found);
    } catch {
      setProblem('This file could not be read. Save it as .xlsx or .csv and try again.');
    }
  };

  return (
    <Card>
      <CardHeader
        title="Choose a file"
        note="Nothing is saved until you have seen the rows."
        action={
          <Button variant="secondary" size="sm" onClick={() => void writeSheet(templateName, columns, [], 'xlsx')}>
            Download an empty sheet
          </Button>
        }
      />
      <CardBody className="grid gap-4">
        <Field id="sheet" label="Spreadsheet, .xlsx or .csv">
          {(control) => <Input {...control} type="file" accept=".xlsx,.csv" onChange={(event) => void choose(event.target.files?.[0])} />}
        </Field>
        {problem && <Alert variant="problem" title={problem} />}
        {reply.message && <Alert variant="problem" title={reply.message} />}
        {reply.followup.notice && <Alert title={reply.followup.notice} />}
        {rows.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p>
              {preview
                ? `${ready} ready, ${countOf(checks, 'duplicate')} likely duplicates that will be skipped, ${errors} with errors.`
                : `${ready} rows.`}
            </p>
            {errors === 0 && ready > 0 && (
              <ActionButton
                state={state}
                labels={{ idle: submit, busy: 'Importing', done: 'Imported' }}
                onClick={async () => {
                  if (!(await send({ rows }))) return;
                  setRows([]);
                  setChecks([]);
                }}
              />
            )}
          </div>
        )}
      </CardBody>
      {checks.length > 0 && (
        <DataTable
          rows={checks.toSorted((first, second) => Number(second.status === 'error') - Number(first.status === 'error') || first.row - second.row)}
          rowKey={(check) => check.row}
          empty=""
          columns={[
            { head: 'Row', cell: (check) => check.row, numeric: true },
            { head: 'Name', cell: (check) => check.name },
            { head: 'Result', cell: (check) => <Badge variant={looks[check.status].variant}>{looks[check.status].label}</Badge> },
            { head: 'What to fix', cell: (check) => check.message },
          ]}
        />
      )}
    </Card>
  );
}
