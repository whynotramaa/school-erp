'use client';

import { useRouter } from 'next/navigation';
import { Fragment, useEffect, useRef, useState, useTransition } from 'react';
import { FormField, type FieldSpec } from '@/shared/forms/fields';
import { addDays, bsText, parseBsDate, today } from '@/shared/calendar';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';

const typingDelay = 300;

const isText = (spec: FieldSpec) => !spec.kind || spec.kind === 'text';
const isSet = (spec: FieldSpec) => {
  if (spec.kind === 'date') return false;
  if (spec.kind === 'select') return String(spec.value ?? '') !== (spec.blank === undefined ? String(spec.options?.[0]?.value ?? '') : '');
  return String(spec.value ?? '') !== '';
};
const foldedClass = (index: number, open: boolean): string => {
  if (index === 0) return 'flex-1 md:w-[320px] md:flex-none';
  return open ? 'w-full md:w-[200px]' : 'w-[200px] max-md:hidden';
};
const sortParam = (): [string, string][] => {
  const sort = new URLSearchParams(window.location.search).get('sort');
  return sort ? [['sort', sort]] : [];
};

export function Filters({ path, fields, dayStep = false, keep = {} }: { path: string; fields: readonly FieldSpec[]; dayStep?: boolean; keep?: Readonly<Record<string, string>> }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [busy, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const current = JSON.stringify(fields.map((spec) => [spec.name, String(spec.value ?? '')]));
  const [shown, setShown] = useState({ current, sent: '', version: 0 });
  if (shown.current !== current) setShown({ current, sent: '', version: shown.sent === current ? shown.version : shown.version + 1 });

  useEffect(() => () => clearTimeout(timer.current), []);

  const apply = () => {
    clearTimeout(timer.current);
    if (!form.current) return;
    const data = new FormData(form.current);
    const entered = fields.map((spec): [string, string] => [spec.name, String(data.get(spec.name) ?? '').trim()]);
    if (fields.some((spec, index) => spec.kind === 'date' && !parseBsDate(entered[index]?.[1] ?? ''))) return;
    const sent = JSON.stringify(entered);
    if (sent === current) return;
    setShown((last) => ({ ...last, sent }));
    startTransition(() => router.replace(`${path}?${new URLSearchParams([...entered.filter(([, value]) => value), ...Object.entries(keep), ...sortParam()])}`, { scroll: false }));
  };

  const step = (spec: FieldSpec, days: number) => {
    const date = parseBsDate(String(spec.value ?? ''));
    if (!date || !form.current) return;
    clearTimeout(timer.current);
    const next = new URLSearchParams([...Object.entries(keep), ...[...new FormData(form.current)].map(([name, value]) => [name, String(value)])]);
    next.set(spec.name, bsText(addDays(date, days)));
    startTransition(() => router.replace(`${path}?${next}`, { scroll: false }));
  };
  const stepButton = (spec: FieldSpec, days: number) => (
    <Button
      type="button"
      variant="secondary"
      size="icon"
      className="filter-button"
      aria-label={days < 0 ? 'Day before' : 'Day after'}
      disabled={busy || (days > 0 && String(spec.value) >= bsText(today()))}
      onClick={() => step(spec, days)}
    >
      <Icon name="next" className={days < 0 ? 'rotate-180' : ''} />
    </Button>
  );

  const [first] = fields;
  const folds = fields.length > 1 && first !== undefined && isText(first);
  const active = fields.filter((spec) => !isText(spec) && isSet(spec)).length;
  const clearable = folds && fields.some(isSet);

  return (
    <form
      ref={form}
      role="search"
      data-busy={busy ? '' : undefined}
      className="mb-4 flex flex-wrap items-start gap-x-4 gap-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
      onChange={(event) => {
        clearTimeout(timer.current);
        const typed = event.target instanceof HTMLInputElement;
        timer.current = setTimeout(apply, typed ? typingDelay : 0);
      }}
    >
      {fields.map((spec, index) => (
        <Fragment key={`${spec.name}/${shown.version}`}>
          <div className={folds ? foldedClass(index, open) : isText(spec) ? 'w-full sm:w-[320px]' : dayStep && spec.kind === 'date' ? 'min-w-0 flex-1 sm:w-[200px] sm:flex-none' : 'w-full sm:w-[200px]'}>
            <FormField id={`filter-${spec.name}`} spec={spec} error={undefined} />
          </div>
          {dayStep && spec.kind === 'date' && (
            <div className="-ml-2 flex gap-1">
              {stepButton(spec, -1)}
              {stepButton(spec, 1)}
            </div>
          )}
          {folds && index === 0 && (
            <Button type="button" variant="secondary" className="filter-button md:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>
              <Icon name="filter" />
              {active > 0 ? `Filters, ${active}` : 'Filters'}
            </Button>
          )}
        </Fragment>
      ))}
      {clearable && (
        <Button type="button" variant="ghost" className="filter-button" onClick={() => startTransition(() => router.replace(path, { scroll: false }))}>
          Clear filters
        </Button>
      )}
      <span role="status" className="sr-only">
        {busy ? 'Loading' : ''}
      </span>
    </form>
  );
}
