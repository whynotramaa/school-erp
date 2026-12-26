'use client';

import type { ComponentProps } from 'react';
import { Button } from './button';
import { Icon } from './icon';

export type ActionState = 'idle' | 'busy' | 'done' | 'error';

const phase = { idle: undefined, busy: 'loading', done: 'done', error: 'error' } as const;

export function ActionButton({
  state,
  labels,
  onClick,
  ...props
}: Omit<ComponentProps<typeof Button>, 'children' | 'asChild'> & {
  state: ActionState;
  labels: Record<'idle' | 'busy' | 'done', string> & { error?: string };
}) {
  const label = labels[state] ?? 'Failed';
  return (
    <>
      <Button
        data-state={phase[state]}
        aria-disabled={state !== 'idle'}
        aria-label={label}
        onClick={(event) => {
          if (state === 'idle') onClick?.(event);
          else event.preventDefault();
        }}
        {...props}
      >
        <span className="mo" aria-hidden="true">
          <span className="s1">{labels.idle}</span>
          <span className="s2">
            <span className="spin" />
            {labels.busy}
          </span>
          <span className="s3">
            <Icon name="check" className="draw" />
            {labels.done}
          </span>
          <span className="s4">
            <Icon name="close" />
            {labels.error ?? 'Failed'}
          </span>
        </span>
      </Button>
      <span role="status" className="sr-only">
        {state === 'idle' ? '' : label}
      </span>
    </>
  );
}
