'use client';

import { cn } from 'cn';
import { useEffect, useRef, useState } from 'react';
import { paymentModeNames } from '@/features/fees/receipt';
import { formatInstant } from '@/shared/calendar';
import { FormField } from '@/shared/forms/fields';
import { TextLink } from '@/shared/layout/text-link';
import { formatAmount, formatMoney, paisa, parseRupees, toRupeeText } from '@/shared/money';
import { saveEntry, type DeviceView } from '@/shared/offline/device';
import { DeviceEntries } from '@/shared/offline/device-entries';
import type { Identity, QueuedEntry } from '@/shared/offline/store';
import type { OfflineFamilies, PaymentPayload } from '@/shared/offline/types';
import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardBody, CardHeader } from '@/shared/ui/card';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Page, PageHeader } from '@/shared/ui/page';
import { SyncStatus } from '@/shared/ui/sync-status';

type Family = OfflineFamilies['families'][number];

const dueOf = (family: Family) => family.children.reduce((total, child) => total + child.due, 0);
const plain = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim();

function matches(family: Family, search: string): boolean {
  const words = [family.name, family.phone, ...family.children.flatMap((child) => [child.name, child.code, child.className])];
  return words.some((word) => plain(word).includes(search));
}

const pendingFor = (queue: readonly QueuedEntry[], family: Family) =>
  queue.filter(({ entry, delivered }) => entry.kind === 'payment' && !delivered && entry.payload.familyId === family.id);

type Draft = Record<string, string>;
type Problems = Record<string, string>;

function readPayment(family: Family, draft: Draft, splitting: boolean): { payload: PaymentPayload } | { problems: Problems } {
  const problems: Problems = {};
  const amount = parseRupees(draft.amount ?? '');
  const reference = (draft.reference ?? '').trim();
  const mode = (draft.mode ?? 'cash') as PaymentPayload['mode'];
  if (!amount) problems.amount = 'Enter the amount you received.';
  if (mode !== 'cash' && !reference) problems.reference = 'Enter the reference number.';
  const splits: { studentId: string; amount: number }[] = [];
  if (splitting) {
    for (const child of family.children) {
      const part = parseRupees(draft[child.id] || '0');
      if (part === null) problems[child.id] = 'Enter an amount.';
      else if (part > 0) splits.push({ studentId: child.id, amount: part });
    }
    const total = splits.reduce((sum, split) => sum + split.amount, 0);
    if (amount && total !== amount) problems.split = `The split adds up to ${formatMoney(total)}, not ${formatMoney(amount)}.`;
  }
  if (!amount || Object.keys(problems).length > 0) return { problems };
  return {
    payload: {
      familyId: family.id,
      studentIds: family.children.map((child) => child.id),
      amount,
      mode,
      reference,
      splits: splitting ? splits : null,
    },
  };
}

function PaymentForm({ family, userId, onSaved }: { family: Family; userId: string; onSaved: (id: string) => void }) {
  const [splitting, setSplitting] = useState(false);
  const [problems, setProblems] = useState<Problems>({});
  const [busy, setBusy] = useState(false);
  const [extra, setExtra] = useState(0);
  const [failed, setFailed] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const due = dueOf(family);

  useEffect(() => {
    form.current?.querySelector<HTMLInputElement>('#amount')?.focus();
  }, []);
  useEffect(() => {
    if (Object.keys(problems).length > 0) form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus();
  }, [problems]);

  return (
    <form
      ref={form}
      noValidate
      className="grid gap-4"
      onInput={() => setExtra(0)}
      onSubmit={async (event) => {
        event.preventDefault();
        const draft = Object.fromEntries([...new FormData(event.currentTarget)].map(([name, value]) => [name, String(value)]));
        const read = readPayment(family, draft, splitting);
        if ('problems' in read) {
          setProblems(read.problems);
          return;
        }
        setProblems({});
        const over = read.payload.amount - Math.max(0, due);
        if (over > 0 && extra !== over) {
          setExtra(over);
          return;
        }
        setBusy(true);
        setFailed(false);
        try {
          onSaved(await saveEntry(userId, `${family.name}, ${formatMoney(read.payload.amount)}`, { kind: 'payment', payload: read.payload }));
        } catch {
          setFailed(true);
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-x-4 gap-y-4 md:grid-cols-3">
        <FormField
          id="amount"
          spec={{ name: 'amount', label: 'Amount received, ₹', kind: 'money', hint: `The family owes ${formatAmount(due)}.` }}
          error={problems.amount}
        />
        <FormField
          id="mode"
          spec={{
            name: 'mode',
            label: 'Paid by',
            kind: 'select',
            options: ['cash', 'esewa', 'khalti', 'nmb_qr'].map((mode) => ({ value: mode, label: paymentModeNames[mode] ?? mode })),
          }}
          error={undefined}
        />
        <FormField
          id="reference"
          spec={{ name: 'reference', label: 'Reference number', hint: 'Not needed for cash' }}
          error={problems.reference}
        />
      </div>
      {family.children.length > 1 && (
        <div className="flex items-center gap-3">
          <Checkbox id="splitting" checked={splitting} onCheckedChange={(checked) => setSplitting(checked === true)} />
          <Label htmlFor="splitting" className="font-normal">
            Choose how much goes to each child
          </Label>
        </div>
      )}
      {splitting && (
        <div className="grid gap-x-4 gap-y-4 md:grid-cols-3">
          {family.children.map((child) => (
            <FormField
              key={child.id}
              id={child.id}
              spec={{ name: child.id, label: child.name, kind: 'money', hint: `Owes ${formatAmount(child.due)}`, value: toRupeeText(Math.max(0, child.due)) }}
              error={problems[child.id]}
            />
          ))}
        </div>
      )}
      {problems.split && <Alert variant="problem" title={problems.split} />}
      {extra > 0 && (
        <Alert variant="waiting" title={`This is ${formatMoney(paisa(extra))} more than the family owes`}>
          Check the amount. If it is right, the extra is kept as credit for their next invoice.
        </Alert>
      )}
      {failed && (
        <Alert variant="problem" title="This payment was not saved">
          The device could not store it. Try again before you take the money.
        </Alert>
      )}
      <Button type="submit" variant="accent" disabled={busy} className="md:justify-self-start">
        {extra > 0 ? 'Save with the extra as credit' : 'Save payment'}
      </Button>
    </form>
  );
}

function SavedPayment({ item, onNext }: { item: QueuedEntry; onNext: () => void }) {
  return (
    <Card>
      <CardHeader title={item.label} note={formatInstant(new Date(item.entry.recordedAt))} action={<SyncStatus state={item.state} />} />
      <CardBody className="grid justify-items-start gap-4">
        {item.state === 'synced' ? (
          <p>Receipt {item.message} is ready.</p>
        ) : (
          <p>{item.message || 'The receipt number is given when this payment syncs. Write a paper receipt if the parent is leaving.'}</p>
        )}
        <div className="flex flex-wrap gap-2">
          {item.state === 'synced' && item.reference && (
            <Button asChild>
              <a href={`/fees/receipts/${item.reference}`}>Print receipt</a>
            </Button>
          )}
          <Button variant="secondary" onClick={onNext}>
            Take another payment
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}

function FamilyAccount({ family, queue, userId, onSaved }: { family: Family; queue: readonly QueuedEntry[]; userId: string; onSaved: (id: string) => void }) {
  const waiting = pendingFor(queue, family);
  return (
    <Card>
      <CardHeader title={`Family of ${family.name}`} note={family.phone} action={<TextLink href={`/fees/families/${family.id}`}>Full account</TextLink>} />
      <ul className="border-t">
        {family.children.map((child) => (
          <li key={child.id} className="flex items-center justify-between gap-4 border-b px-inset py-3">
            <span className="min-w-0">
              <span className="block truncate">{child.name}</span>
              <span className="block text-sm text-muted-foreground">
                {child.code}
                {child.className && `, ${child.className}`}
              </span>
            </span>
            <span className="tabular-nums">{formatMoney(child.due)}</span>
          </li>
        ))}
        {family.credit > 0 && (
          <li className="flex items-center justify-between gap-4 border-b px-inset py-3">
            <span>Credit from earlier payments</span>
            <span className="tabular-nums">{formatMoney(family.credit)}</span>
          </li>
        )}
      </ul>
      <CardBody className="grid gap-4">
        {waiting.length > 0 && (
          <Alert variant="waiting" title="A payment from this family is still waiting to sync">
            The dues above do not include it yet.
          </Alert>
        )}
        <PaymentForm family={family} userId={userId} onSaved={onSaved} />
      </CardBody>
    </Card>
  );
}

export function CollectFees({ identity, families, queue }: DeviceView & { identity: Identity }) {
  const [search, setSearch] = useState('');
  const [familyId, setFamilyId] = useState(() => location.hash.slice(1));
  const [savedId, setSavedId] = useState('');
  const [active, setActive] = useState(0);
  const searchBox = useRef<HTMLDivElement>(null);
  const family = families?.families.find(({ id }) => id === familyId);
  const saved = queue.find(({ id }) => id === savedId);
  const wanted = plain(search);
  const searching = wanted.length > 1;
  const found = searching ? (families?.families.filter((candidate) => matches(candidate, wanted)).slice(0, 12) ?? []) : (families?.families.filter((candidate) => dueOf(candidate) > 0) ?? []).toSorted((first, second) => dueOf(second) - dueOf(first)).slice(0, 8);
  const marked = Math.min(active, found.length - 1);

  const listed = !saved && !family;
  useEffect(() => {
    if (listed && window.matchMedia('(pointer: fine)').matches) searchBox.current?.querySelector('input')?.focus();
  }, [listed]);

  const startAgain = () => {
    setActive(0);
    setSearch('');
    setFamilyId('');
    setSavedId('');
  };

  return (
    <Page>
      <PageHeader title="Collect fees" note={families ? `Dues as of ${formatInstant(new Date(families.loadedAt))}` : 'Loading the families'} />
      <div className="grid max-w-[760px] gap-4">
        {saved && <SavedPayment item={saved} onNext={startAgain} />}
        {!saved && (
          <div ref={searchBox}>
          <Field id="search" label="Find a family" hint="Child, parent, student ID or phone">
            {(control) => (
              <Input
                {...control}
                type="search"
                autoComplete="off"
                role="combobox"
                aria-expanded={listed && found.length > 0}
                aria-controls="found-families"
                aria-activedescendant={listed && found[marked] ? `family-${found[marked].id}` : undefined}
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setFamilyId('');
                  setActive(0);
                }}
                onKeyDown={(event) => {
                  if (!listed || found.length === 0 || event.nativeEvent.isComposing) return;
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    setActive((marked + (event.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length);
                  }
                  if (event.key === 'Enter' && searching) {
                    event.preventDefault();
                    setFamilyId(found[marked]?.id ?? '');
                  }
                }}
              />
            )}
          </Field>
          </div>
        )}
        {listed && families && (searching || found.length > 0) && (
          <Card>
            {!searching && <CardHeader title="Families who owe the most" />}
            {found.length === 0 && <p className="p-inset text-muted-foreground">No family matches that. Try the child’s first name or student ID.</p>}
            <ul id="found-families" role="listbox" aria-label="Families">
              {found.map((candidate, index) => (
                <li key={candidate.id} role="presentation" className="border-t first:border-t-0">
                  <button
                    type="button"
                    role="option"
                    id={`family-${candidate.id}`}
                    aria-selected={index === marked}
                    onPointerMove={() => setActive(index)}
                    onClick={() => setFamilyId(candidate.id)}
                    className={cn(
                      'flex min-h-16 w-full items-center justify-between gap-4 px-inset py-2 text-left focus-visible:-outline-offset-2',
                      index === marked && searching ? 'bg-secondary' : 'hover:bg-secondary',
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{candidate.name}</span>
                      <span className="block truncate text-sm text-muted-foreground">
                        {candidate.children.map((child) => child.name).join(', ')}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">{formatMoney(dueOf(candidate))}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {!saved && family && (
          <FamilyAccount key={family.id} family={family} queue={queue} userId={identity.userId} onSaved={setSavedId} />
        )}
        <DeviceEntries kind="payment" />
      </div>
    </Page>
  );
}
