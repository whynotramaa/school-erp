import { cn } from 'cn';
import type { ComponentProps } from 'react';
import { Icon } from './icon';

function NativeSelect({ className, ...props }: ComponentProps<'select'>) {
  return (
    <div data-slot="native-select" className={cn('inp pick', className)}>
      <select {...props} />
      <Icon name="expand" className="chev" />
    </div>
  );
}

export { NativeSelect };
