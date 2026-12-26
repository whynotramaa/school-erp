import { cn } from 'cn';
import type { ComponentProps } from 'react';

function Switch({ label, className, ...props }: Omit<ComponentProps<'input'>, 'type'> & { label: string }) {
  return (
    <label className={cn('sw relative', className)}>
      <input type="checkbox" role="switch" {...props} />
      <span className="track" />
      {label}
    </label>
  );
}

export { Switch };
