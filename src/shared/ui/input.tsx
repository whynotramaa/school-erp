import { cn } from 'cn';
import type { ComponentProps, ReactNode } from 'react';
import { Icon, type IconName } from './icon';

function Input({ className, icon, prefix, end, ...props }: Omit<ComponentProps<'input'>, 'prefix'> & { icon?: IconName; prefix?: string; end?: ReactNode }) {
  return (
    <div data-slot="input" className={cn('inp', className)}>
      {icon && <Icon name={icon} />}
      {prefix && <span className="pre">{prefix}</span>}
      <input {...props} />
      {end}
    </div>
  );
}

export { Input };
