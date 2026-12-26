import { z } from 'zod';
import { paymentModes } from '@/features/fees/tables';
import { bsDateInput, idInput, nameInput, positiveRupeesInput, reasonInput, textInput } from '@/shared/input';

export const photoLimitBytes = 200_000;

export const expenseInput = z.object({
  date: bsDateInput,
  categoryId: idInput,
  amount: positiveRupeesInput,
  mode: z.enum(paymentModes),
  note: textInput,
  photo: z.string().max(Math.ceil((photoLimitBytes * 4) / 3) + 100, 'The photo is too large.').default(''),
});

export const categoryInput = z.object({ name: nameInput });
export const voidExpenseInput = z.object({ expenseId: idInput, reason: reasonInput });
