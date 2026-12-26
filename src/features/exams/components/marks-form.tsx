'use client';

import { useState, type KeyboardEvent } from 'react';
import { saveMarks } from '@/features/exams/actions';
import { parseMark } from '@/features/exams/rules';
import { LeaveGuard } from '@/shared/forms/leave-guard';
import { callAction } from '@/shared/forms/use-action';
import { ActionButton } from '@/shared/ui/action-button';
import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardBody } from '@/shared/ui/card';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { toast } from '@/shared/ui/toast';

export type MarkRow = { id: string; name: string; rollNumber: number; theory: string; practical: string };
type Part = 'theory' | 'practical';

const steps: Record<string, number> = { Enter: 1, ArrowDown: 1, ArrowUp: -1 };
const away = 'AB';

const moveDown = (event: KeyboardEvent<HTMLInputElement>, part: Part) => {
  const step = steps[event.key];
  if (!step) return;
  event.preventDefault();
  const column = [...(event.currentTarget.closest('ul')?.querySelectorAll<HTMLInputElement>(`[data-part=${part}]`) ?? [])];
  column[column.indexOf(event.currentTarget) + step]?.focus();
};

export function MarksForm({
  examSubjectId,
  sectionId,
  students,
  theoryFull,
  practicalFull,
}: {
  examSubjectId: string;
  sectionId: string;
  students: readonly MarkRow[];
  theoryFull: number;
  practicalFull: number;
}) {
  const [rows, setRows] = useState(students);
  const [beforeAway, setBeforeAway] = useState<ReadonlyMap<string, string>>(new Map());
  const [saved, setSaved] = useState(students);
  const [busy, setBusy] = useState<'' | 'draft' | 'submit'>('');
  const [problem, setProblem] = useState('');
  const parts: { name: Part; label: string; full: number }[] = [
    { name: 'theory', label: 'Theory', full: theoryFull },
    ...(practicalFull > 0 ? [{ name: 'practical' as const, label: 'Practical', full: practicalFull }] : []),
  ];
  const cells = rows.flatMap((row) => parts.map((part) => parseMark(row[part.name], part.full)));
  const empty = cells.filter((mark) => mark === 'empty').length;
  const wrong = cells.filter((mark) => mark === 'invalid').length;

  const change = (id: string, part: Part, value: string) => setRows(rows.map((row) => (row.id === id ? { ...row, [part]: value } : row)));

  const toggleAway = (row: MarkRow, part: Part) => {
    const key = `${row.id}/${part}`;
    if (row[part] === away) {
      change(row.id, part, beforeAway.get(key) ?? '');
      return;
    }
    setBeforeAway(new Map(beforeAway).set(key, row[part]));
    change(row.id, part, away);
  };

  const save = async (submit: boolean) => {
    setBusy(submit ? 'submit' : 'draft');
    setProblem('');
    const entries = rows.map((row) => ({ studentId: row.id, theory: row.theory, practical: row.practical }));
    const result = await callAction(() => saveMarks({ examSubjectId, sectionId, submit, entries }));
    setBusy('');
    if (result.ok) {
      setSaved(rows);
      toast(submit ? 'Marks submitted' : 'Draft saved', { type: 'success' });
    } else setProblem(Object.values(result.fields)[0] ?? result.message);
  };

  return (
    <div className="grid gap-4">
      <LeaveGuard active={rows !== saved} />
      <p className="text-muted-foreground">Tap AB, or type it, if a child missed the exam. A zero counts as a score.</p>
      <Card>
        <div className="flex gap-3 border-b px-inset py-2 text-sm text-muted-foreground">
          <span className="flex-1">Student</span>
          {parts.map((part) => (
            <span key={part.name} className="w-[96px] text-right">
              {part.label}, {part.full}
            </span>
          ))}
        </div>
        <ul className="divide-y">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center gap-3 px-inset py-2">
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2">{row.name}</span>
                <span className="block text-sm text-muted-foreground">Roll {row.rollNumber}</span>
              </span>
              {parts.map((part) => {
                const invalid = parseMark(row[part.name], part.full) === 'invalid';
                return (
                  <Input
                    key={part.name}
                    aria-label={`${part.label} for ${row.name}`}
                    aria-invalid={invalid}
                    data-part={part.name}
                    onKeyDown={(event) => moveDown(event, part.name)}
                    inputMode="decimal"
                    autoComplete="off"
                    className="w-[96px] shrink-0 tabular-nums [&_input]:text-right"
                    value={row[part.name]}
                    onChange={(event) => change(row.id, part.name, event.target.value.toUpperCase())}
                    end={
                      <button
                        type="button"
                        aria-label={`${row.name} was absent for ${part.label}`}
                        aria-pressed={row[part.name] === away}
                        tabIndex={-1}
                        className="order-first -ml-[11px] h-full w-[36px] shrink-0 touch-manipulation rounded-l-[9px] border-r text-xs text-muted-foreground hover:bg-secondary aria-pressed:bg-rose aria-pressed:text-tone-ink"
                        onClick={() => toggleAway(row, part.name)}
                      >
                        AB
                      </button>
                    }
                  />
                );
              })}
            </li>
          ))}
        </ul>
      </Card>
      <Card className="sticky bottom-3">
        <CardBody className="grid gap-3">
          {problem && <Alert variant="problem" title={problem} />}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground" aria-live="polite">
              {wrong > 0 ? `${wrong} marks are above the full marks or not a number` : empty > 0 ? `${empty} left to enter` : 'Every mark is entered'}
            </p>
            <div className="flex gap-2">
              <ActionButton
                variant="secondary"
                state={busy === 'draft' ? 'busy' : 'idle'}
                labels={{ idle: 'Save draft', busy: 'Saving', done: 'Saved' }}
                disabled={busy === 'submit' || wrong > 0}
                onClick={() => void save(false)}
              />
              <Dialog>
                <DialogTrigger asChild>
                  <Button disabled={busy !== '' || wrong > 0 || empty > 0}>{busy === 'submit' ? 'Submitting' : 'Submit'}</Button>
                </DialogTrigger>
                <DialogContent title="Submit these marks?" description="You cannot change them afterwards. The Admin can return the sheet to you.">
                  <DialogClose asChild>
                    <Button onClick={() => void save(true)}>Submit marks</Button>
                  </DialogClose>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
