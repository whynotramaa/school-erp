import { z } from 'zod';
import { bsMonthInput, idInput, nameInput, optionalIdInput, positiveRupeesInput, reasonInput, rupeesInput } from '@/shared/input';
import { paisa } from '@/shared/money';
import { paymentModes } from './tables';

const paisaInput = z
  .number()
  .int()
  .positive('Enter an amount above zero.')
  .max(1_000_000_000)
  .transform((value) => paisa(value));

export const paymentInput = z
  .object({
    familyId: idInput,
    studentIds: z.array(idInput).min(1).max(30),
    amount: paisaInput,
    mode: z.enum(paymentModes),
    reference: z.string().trim().max(100).default(''),
    splits: z
      .array(z.object({ studentId: idInput, amount: paisaInput }))
      .min(1)
      .nullable()
      .default(null),
  })
  .refine((input) => input.mode === 'cash' || input.reference !== '', {
    path: ['reference'],
    message: 'Enter the reference number.',
  })
  .refine((input) => !input.splits || input.splits.reduce((total, split) => total + split.amount, 0) === input.amount, {
    path: ['splits'],
    message: 'The split must add up to the amount.',
  });

export type PaymentInput = z.output<typeof paymentInput>;

export const feeHeadInput = z.object({ name: nameInput });
export const rateInput = z.object({
  feeHeadId: idInput,
  classId: optionalIdInput,
  amount: rupeesInput,
  effectiveFrom: bsMonthInput,
});

export const chargeInput = z.object({
  target: z.enum(['student', 'class']),
  studentId: optionalIdInput,
  classId: optionalIdInput,
  feeHeadId: idInput,
  amount: positiveRupeesInput,
  month: bsMonthInput,
  description: nameInput,
});

export const invoiceRunInput = z.object({ month: bsMonthInput });
export const reversePaymentInput = z.object({ paymentId: idInput, reason: reasonInput });
export const reverseLineInput = z.object({ lineId: idInput, reason: reasonInput });
export const receiptInput = z.object({ receiptId: idInput });

export const openingRowsInput = z.object({
  rows: z
    .array(z.object({ code: z.string().trim(), dues: rupeesInput, advance: rupeesInput }))
    .min(1, 'The file has no rows.')
    .max(2000),
});
