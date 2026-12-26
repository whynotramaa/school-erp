'use client';

import { useState } from 'react';
import { bsText, formatAd, formatBs, parseBsDate, today } from '@/shared/calendar';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { NativeSelect } from '@/shared/ui/native-select';
import { PasswordInput } from '@/shared/ui/password-input';
import { Segmented } from '@/shared/ui/segmented';
import { Textarea } from '@/shared/ui/textarea';

export type Option = { value: string | number; label: string };

export type FieldSpec = {
  name: string;
  label: string;
  kind?: 'text' | 'email' | 'tel' | 'number' | 'money' | 'date' | 'time' | 'select' | 'choice' | 'checkbox' | 'longText' | 'password' | 'newPassword' | 'signInName';
  hint?: string;
  value?: string | number | boolean;
  options?: readonly Option[];
  blank?: string;
  wide?: boolean;
  optional?: boolean;
  fills?: { name: string; values: Readonly<Record<string, string | number>> };
};

const fillOther = (select: HTMLSelectElement, fills: NonNullable<FieldSpec['fills']>) => {
  const other = select.form?.elements.namedItem(fills.name);
  if (!(other instanceof HTMLInputElement) || (other.value && other.value !== other.dataset.filled)) return;
  other.value = String(fills.values[select.value] ?? '');
  other.dataset.filled = other.value;
};

type FieldProps = { id: string; spec: FieldSpec; error: string | undefined };

const dashed = (text: string): string => {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6)].filter(Boolean).join('-');
};

const dateHint = (text: string, hint: string): string => {
  const date = parseBsDate(text);
  return date ? `${formatBs(date)} (${formatAd(date)})` : hint;
};

const fullDate = 10;

function DateField({ id, spec, error }: FieldProps) {
  const [text, setText] = useState(String(spec.value ?? ''));
  const shown = text.length === fullDate && !parseBsDate(text) ? 'This date does not exist.' : error;
  return (
    <Field id={id} label={spec.label} optional={spec.optional ?? false} hint={dateHint(text, spec.hint ?? 'B.S. year, month, day')} {...(shown ? { error: shown } : {})}>
      {(control) => (
        <Input
          {...control}
          name={spec.name}
          inputMode="numeric"
          autoComplete="off"
          placeholder={bsText(today())}
          className="tabular-nums"
          value={text}
          onChange={(event) => setText(event.target.value.length < text.length ? event.target.value : dashed(event.target.value))}
        />
      )}
    </Field>
  );
}

function ChoiceField({ id, spec, error }: FieldProps) {
  const [value, setValue] = useState(String(spec.value ?? ''));
  return (
    <Field id={id} label={spec.label} hint={spec.hint ?? ''} {...(error ? { error } : {})}>
      {(control) => (
        <Segmented
          id={id}
          aria-describedby={control['aria-describedby']}
          name={spec.name}
          label={spec.label}
          options={(spec.options ?? []).map((option) => ({ value: String(option.value), label: option.label }))}
          value={value}
          onChange={setValue}
          className="justify-self-start"
        />
      )}
    </Field>
  );
}

const inputAttributes = {
  text: { type: 'text' },
  email: { type: 'email', autoComplete: 'off' },
  tel: { type: 'tel' },
  number: { type: 'text', inputMode: 'numeric', className: 'tabular-nums' },
  money: { type: 'text', inputMode: 'decimal', className: 'tabular-nums' },
  time: { type: 'time', className: 'tabular-nums' },
  signInName: { type: 'text', autoComplete: 'username', autoCapitalize: 'none', spellCheck: false },
} as const;

export function FormField({ id, spec, error }: FieldProps) {
  const { name, label, kind = 'text', hint = '', value } = spec;
  if (kind === 'date') return <DateField id={id} spec={spec} error={error} />;
  if (kind === 'choice') return <ChoiceField id={id} spec={spec} error={error} />;
  if (kind === 'checkbox') {
    return (
      <div className="flex items-center gap-3">
        <Checkbox id={id} name={name} defaultChecked={value === true} />
        <Label htmlFor={id} className="font-normal">
          {label}
        </Label>
      </div>
    );
  }
  return (
    <Field id={id} label={label} optional={spec.optional ?? false} hint={hint} {...(error ? { error } : {})}>
      {(control) => {
        const shared = { ...control, name };
        const defaultValue = typeof value === 'boolean' ? '' : (value ?? '');
        if (kind === 'select') {
          return (
            <NativeSelect {...shared} defaultValue={defaultValue} onChange={(event) => spec.fills && fillOther(event.currentTarget, spec.fills)}>
              {spec.blank !== undefined && <option value="">{spec.blank}</option>}
              {spec.options?.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          );
        }
        if (kind === 'password' || kind === 'newPassword') {
          return <PasswordInput {...shared} autoComplete={kind === 'password' ? 'current-password' : 'new-password'} />;
        }
        if (kind === 'longText') return <Textarea {...shared} defaultValue={defaultValue} />;
        return <Input {...shared} {...inputAttributes[kind]} defaultValue={defaultValue} />;
      }}
    </Field>
  );
}
