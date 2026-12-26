import { cn } from 'cn';
import type { ComponentProps } from 'react';

function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <div data-slot="textarea" className={cn('inp ta', className)}>
      <textarea rows={3} {...props} />
    </div>
  );
}

export { Textarea };
