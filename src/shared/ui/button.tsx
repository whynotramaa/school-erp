import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';

const buttonVariants = cva('btn', {
  variants: {
    variant: {
      default: 'acc',
      accent: 'acc',
      secondary: 'sec2',
      ghost: 'gh',
      destructive: 'dan',
      link: 'lnk',
    },
    size: {
      default: '',
      sm: 'sm',
      lg: 'lg',
      icon: 'ibtn',
      'icon-sm': 'ibtn sm',
    },
  },
  defaultVariants: { variant: 'default', size: 'default' },
});

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button';
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { Button, buttonVariants };
