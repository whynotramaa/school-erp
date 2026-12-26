import type { ReactNode } from 'react';
import { Label } from './label';
import { Swap } from './swap';

type ControlProps = { id: string; 'aria-describedby': string; 'aria-invalid': boolean };

export function Field({
  id,
  label,
  hint = '',
  error,
  optional = false,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: (control: ControlProps) => ReactNode;
}) {
  return (
    <div className="fld" data-state={error ? 'error' : undefined}>
      <Label htmlFor={id}>
        {label}
        {optional && <span className="optional">Optional</span>}
      </Label>
      {children({ id, 'aria-describedby': `${id}-help`, 'aria-invalid': Boolean(error) })}
      <div id={`${id}-help`} aria-live="polite" className="hint">
        <Swap align="start" active={error ? 'error' : 'hint'} items={{ hint, error }} />
      </div>
    </div>
  );
}
