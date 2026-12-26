'use client';

import { useState, type ComponentProps } from 'react';
import { Button } from './button';
import { Icon } from './icon';
import { Input } from './input';

function PasswordInput(props: Omit<ComponentProps<typeof Input>, 'type' | 'end'>) {
  const [shown, setShown] = useState(false);
  return (
    <Input
      {...props}
      type={shown ? 'text' : 'password'}
      end={
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={shown ? 'Hide password' : 'Show password'}
          data-shown={shown ? '1' : '0'}
          onClick={() => setShown(!shown)}
        >
          <span className="eye-t">
            <Icon name="show" className="e1" />
            <Icon name="hide" className="e2" />
          </span>
        </Button>
      }
    />
  );
}

export { PasswordInput };
