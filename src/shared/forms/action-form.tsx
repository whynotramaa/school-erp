'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { Followup, FormAction } from '@/shared/access/action';
import { ActionButton } from '@/shared/ui/action-button';
import { Alert } from '@/shared/ui/alert';
import { HoldButton } from '@/shared/ui/hold-button';
import { Credentials } from './credentials';
import { FormField, type FieldSpec } from './fields';
import { LeaveGuard } from './leave-guard';
import { useAction } from './use-action';

export type FormProps = {
  action: FormAction;
  fields?: readonly FieldSpec[];
  fixed?: Record<string, unknown>;
  submit: string;
  destructive?: boolean;
  hold?: boolean;
  onSaved?: (followup: Followup) => void;
  beside?: ReactNode;
  after?: ReactNode;
  onDirty?: (dirty: boolean) => void;
};

export function ActionForm({ action, fields = [], fixed = {}, submit, destructive = false, hold = false, onSaved, beside, after, onDirty }: FormProps) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [version, setVersion] = useState(0);
  const [dirty, setDirty] = useState(false);
  const { state, reply, send } = useAction(action);
  const shownErrors = fields.some((field) => reply.fields[field.name]);
  const { credentials, notice } = reply.followup;
  const markDirty = (next: boolean) => {
    setDirty(next);
    onDirty?.(next);
  };
  useEffect(() => {
    if (Object.keys(reply.fields).length > 0) form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus();
  }, [reply.fields]);
  return (
    <form
      ref={form}
      noValidate
      className="grid gap-4"
      onInput={() => !dirty && markDirty(true)}
      onSubmit={async (event) => {
        event.preventDefault();
        const entered = Object.fromEntries(new FormData(event.currentTarget));
        const followup = await send({ ...entered, ...fixed });
        if (!followup) return;
        markDirty(false);
        setVersion(version + 1);
        onSaved?.(followup);
      }}
    >
      {fields.length > 0 && (
        <div key={version} className="grid gap-x-4 gap-y-4 md:grid-cols-2">
          {fields.map((spec) => (
            <div key={spec.name} className={spec.wide || spec.kind === 'longText' ? 'min-w-0 md:col-span-2' : 'min-w-0'}>
              <FormField id={`${id}${spec.name}`} spec={spec} error={reply.fields[spec.name]} />
            </div>
          ))}
        </div>
      )}
      {after}
      {reply.message && !shownErrors && <Alert variant="problem" title={reply.message} />}
      {notice && <Alert title={notice} />}
      {credentials && <Credentials {...credentials} />}
      {!onDirty && <LeaveGuard active={dirty && fields.length > 2} />}
      <div className="flex flex-wrap items-center gap-3">
        {hold ? (
          <HoldButton variant="destructive" disabled={state === 'busy'} onHold={() => form.current?.requestSubmit()}>
            {submit}
          </HoldButton>
        ) : (
          <ActionButton
            type="submit"
            variant={destructive ? 'destructive' : 'default'}
            state={state}
            labels={{ idle: submit, busy: 'Saving', done: 'Saved' }}
          />
        )}
        {beside}
      </div>
    </form>
  );
}
