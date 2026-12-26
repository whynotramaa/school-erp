'use client';

import { useState } from 'react';
import { recordExpense } from '@/features/expenses/actions';
import { photoLimitBytes } from '@/features/expenses/input';
import { ActionForm } from '@/shared/forms/action-form';
import type { FieldSpec } from '@/shared/forms/fields';
import { PhotoField } from '@/shared/forms/photo-field';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/shared/ui/dialog';
import { toast } from '@/shared/ui/toast';

export function ExpenseForm({ fields, startOpen }: { fields: readonly FieldSpec[]; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [dirty, setDirty] = useState(false);
  const [photo, setPhoto] = useState('');
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setDirty(false);
        setPhoto('');
      }}
    >
      <DialogTrigger asChild>
        <Button variant="accent">Record expense</Button>
      </DialogTrigger>
      <DialogContent title="Record an expense" onInteractOutside={(event) => (dirty || photo) && event.preventDefault()}>
        <ActionForm
          action={recordExpense}
          fields={fields}
          fixed={{ photo }}
          submit="Record expense"
          after={<PhotoField label="Photo of the bill" limitBytes={photoLimitBytes} onChange={setPhoto} />}
          onDirty={setDirty}
          onSaved={() => {
            setOpen(false);
            setPhoto('');
            toast('Expense recorded', { type: 'success' });
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
