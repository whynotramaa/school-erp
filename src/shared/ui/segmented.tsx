'use client';

import { cn } from 'cn';
import { RadioGroup } from 'radix-ui';
import type { ComponentProps } from 'react';
import { useIndicator } from './use-indicator';

export function Segmented<Value extends string>({
  label,
  options,
  value,
  onChange,
  className,
  ...root
}: {
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
  className?: string;
} & Pick<ComponentProps<typeof RadioGroup.Root>, 'id' | 'name' | 'aria-describedby'>) {
  const { box, bar } = useIndicator<HTMLDivElement>(value);
  return (
    <RadioGroup.Root
      ref={box}
      {...root}
      aria-label={label}
      orientation="horizontal"
      value={value}
      onValueChange={(next) => onChange(next as Value)}
      className={cn('seg', className)}
    >
      <span ref={bar} aria-hidden="true" className="ind" />
      {options.map((option) => (
        <RadioGroup.Item key={option.value} value={option.value}>
          {option.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
