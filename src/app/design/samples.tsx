'use client';

import { useEffect, useRef, useState } from 'react';
import { ActionButton, type ActionState } from '@/shared/ui/action-button';
import { Button } from '@/shared/ui/button';
import { Card, CardHeader } from '@/shared/ui/card';
import { Checkbox } from '@/shared/ui/checkbox';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/shared/ui/dialog';
import { Field } from '@/shared/ui/field';
import { HoldButton } from '@/shared/ui/hold-button';
import { Icon } from '@/shared/ui/icon';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Menu, MenuItem, MenuSeparator } from '@/shared/ui/menu';
import { NativeSelect } from '@/shared/ui/native-select';
import { PasswordInput } from '@/shared/ui/password-input';
import { RollingNumber } from '@/shared/ui/rolling-number';
import { Segmented } from '@/shared/ui/segmented';
import { Steps } from '@/shared/ui/steps';
import { Swap } from '@/shared/ui/swap';
import { SyncStatus, type SyncState } from '@/shared/ui/sync-status';
import { toast } from '@/shared/ui/toast';

const saveLabels = { idle: 'Save payment', busy: 'Saving', done: 'Saved', error: 'Not saved' };

function useSample(result: 'done' | 'error') {
  const [state, setState] = useState<ActionState>('idle');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const run = () => {
    setState('busy');
    timers.current = [setTimeout(() => setState(result), 1300), setTimeout(() => setState('idle'), 3200)];
  };
  return { state, run };
}

export function MorphSample() {
  const saved = useSample('done');
  const failed = useSample('error');
  return (
    <>
      <ActionButton state={saved.state} labels={saveLabels} onClick={saved.run} />
      <ActionButton
        variant="secondary"
        state={failed.state}
        labels={{ idle: 'Send reminder', busy: 'Sending', done: 'Sent', error: 'No email on file' }}
        onClick={failed.run}
      />
    </>
  );
}

export function HoldSample() {
  return (
    <HoldButton onHold={() => toast('Charge reversed', { type: 'error', description: '₹1,500 returned as credit' })}>
      <Icon name="reverse" />
      Hold to reverse
    </HoldButton>
  );
}

export function FormSample() {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const { state, run } = useSample('done');
  return (
    <form
      noValidate
      className="grid gap-x-4 gap-y-3 md:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (Number(amount) > 0) run();
        else setError('Enter the amount you received.');
      }}
    >
      <Field id="amount" label="Amount received" hint="The family owes ₹3,700." error={error}>
        {(control) => (
          <Input
            {...control}
            prefix="₹"
            inputMode="numeric"
            className="tabular-nums"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value.replace(/\D/g, ''));
              setError('');
            }}
          />
        )}
      </Field>
      <Field id="mode" label="Paid by">
        {(control) => (
          <NativeSelect {...control} defaultValue="cash">
            <option value="cash">Cash</option>
            <option value="bank">Bank transfer</option>
            <option value="cheque">Cheque</option>
          </NativeSelect>
        )}
      </Field>
      <Field id="password" label="Your password" hint="Needed above ₹10,000.">
        {(control) => <PasswordInput {...control} icon="locked" autoComplete="off" defaultValue="kyambridge" />}
      </Field>
      <div className="flex items-center gap-2 md:pt-3">
        <Checkbox id="print" defaultChecked />
        <Label htmlFor="print">Print a receipt after saving</Label>
      </div>
      <ActionButton type="submit" state={state} labels={saveLabels} className="justify-self-start" />
    </form>
  );
}

const ranges = [
  { value: 'day', label: 'Day' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const;
const totals = { day: 12400, month: 318500, year: 2964000 };

export function RangeSample() {
  const [range, setRange] = useState<keyof typeof totals>('month');
  return (
    <>
      <Segmented label="Period" options={ranges} value={range} onChange={setRange} className="self-center" />
      <p className="text-center text-xl font-medium">
        <RollingNumber value={totals[range]} digits={7} />
      </p>
    </>
  );
}

const syncOrder: readonly SyncState[] = ['onDevice', 'syncing', 'synced', 'attention'];

export function SyncSample() {
  const [step, setStep] = useState(1);
  return (
    <>
      <SyncStatus align="end" state={syncOrder[step] ?? 'onDevice'} />
      <Button variant="secondary" size="sm" onClick={() => setStep((step + 1) % syncOrder.length)}>
        Next state
      </Button>
    </>
  );
}

const admission = ['Student', 'Family', 'Fees'];

export function StepsSample() {
  const [step, setStep] = useState(1);
  return (
    <>
      <Steps items={admission} current={step} />
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Back
        </Button>
        <Button size="sm" disabled={step === admission.length} onClick={() => setStep(step + 1)}>
          Continue
        </Button>
      </div>
    </>
  );
}

export function DialogSample() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Icon name="remove" />
          Remove student
        </Button>
      </DialogTrigger>
      <DialogContent
        icon="remove"
        tone="bad"
        title="Remove Aarav Shrestha?"
        description="Aarav leaves the Class 8 roll today. Attendance, marks and receipts stay in the records."
        footer={
          <>
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button variant="destructive" onClick={() => toast('Student removed', { action: { label: 'Undo', onClick: () => toast('Student restored', { type: 'success' }) } })}>
                Remove student
              </Button>
            </DialogClose>
          </>
        }
      />
    </Dialog>
  );
}

const facts = [
  ['Class', 'Class 8, roll 14'],
  ['Attendance this term', '42 of 44 days'],
  ['Fees due', '₹1,700'],
] as const;

export function PanelSample({ side }: { side: 'right' | 'bottom' }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="secondary">{side === 'right' ? 'Open student' : 'Open receipt'}</Button>
      </DialogTrigger>
      <DialogContent
        side={side}
        title={side === 'right' ? 'Aarav Shrestha' : 'Receipt 1042'}
        footer={
          <DialogClose asChild>
            <Button>Done</Button>
          </DialogClose>
        }
      >
        <dl className="divide-y border-y">
          {facts.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-3 py-3 text-sm">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}

export function MenuSample() {
  return (
    <Menu
      trigger={
        <Button variant="secondary">
          Actions
          <Icon name="expand" />
        </Button>
      }
    >
      <MenuItem icon="edit">Edit details</MenuItem>
      <MenuItem icon="print">Print ID card</MenuItem>
      <MenuItem icon="invite">Invite parent</MenuItem>
      <MenuSeparator />
      <MenuItem icon="remove" danger>
        Remove student
      </MenuItem>
    </Menu>
  );
}

const wait = () => new Promise((resolve) => setTimeout(resolve, 1600));

export function ToastSample() {
  return (
    <>
      <Button variant="secondary" onClick={() => toast('Payment recorded', { type: 'success', description: 'Receipt 1042, ₹3,700' })}>
        Success
      </Button>
      <Button variant="secondary" onClick={() => toast('Payment not saved', { type: 'error', description: 'The amount is more than the balance' })}>
        Error
      </Button>
      <Button variant="secondary" onClick={() => toast('Three classes not marked', { type: 'warning', description: 'Attendance closes at 11:00' })}>
        Warning
      </Button>
      <Button variant="secondary" onClick={() => void toast.promise(wait(), { loading: 'Exporting 412 rows', success: 'Export ready', error: 'Export failed' })}>
        Promise
      </Button>
    </>
  );
}

const pupils = ['Aayush Adhikari', 'Anjali Bhandari', 'Bibek Chaudhary', 'Diya Gurung', 'Kritika Karki', 'Manish Lama'];

export function AttendanceSample() {
  const [absent, setAbsent] = useState<ReadonlySet<number>>(new Set([4]));
  const toggle = (roll: number) => {
    const next = new Set(absent);
    if (!next.delete(roll)) next.add(roll);
    setAbsent(next);
  };
  return (
    <Card>
      <CardHeader
        title="Class 5 A"
        note="Sunday, 12 Poush 2083"
        action={
          <p className="flex items-center gap-1">
            <RollingNumber value={absent.size} digits={1} className="font-medium text-foreground" /> absent of {pupils.length}
          </p>
        }
      />
      {pupils.map((name, index) => {
        const roll = index + 1;
        const away = absent.has(roll);
        return (
          <button key={roll} type="button" className="roll" aria-pressed={away} aria-label={`${roll}, ${name}, absent`} onClick={() => toggle(roll)}>
            <span className="text-faint tabular-nums">{roll}</span>
            <span className="truncate">{name}</span>
            <Swap
              align="end"
              active={away ? 'absent' : 'present'}
              items={{
                present: <span className="text-muted-foreground">Present</span>,
                absent: <span className="font-medium text-destructive">Absent</span>,
              }}
            />
          </button>
        );
      })}
    </Card>
  );
}
