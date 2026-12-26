import { z } from 'zod';
import { bsMonth, parseAdDate, parseBsDate, type AdDate, type BsMonth } from '@/shared/calendar';
import { parseRupees, type Paisa } from '@/shared/money';

export const idInput = z.uuid('Choose one.');
export const nameInput = z.string().trim().min(1, 'This is required.').max(120, 'Use 120 characters or fewer.');
export const textInput = z.string().trim().max(500, 'Use 500 characters or fewer.').default('');
export const reasonInput = z.string().trim().min(3, 'Give a reason.').max(500, 'Use 500 characters or fewer.');
export const emailInput = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email.'));

export const bsDateInput = z.string().transform((text, context): AdDate => {
  const date = parseBsDate(text);
  if (date) return date;
  context.addIssue({ code: 'custom', message: 'Enter a B.S. date such as 2083-09-11.' });
  return z.NEVER;
});

export const adDateInput = z.string().transform((text, context): AdDate => {
  const date = parseAdDate(text);
  if (date) return date;
  context.addIssue({ code: 'custom', message: 'Enter a valid date.' });
  return z.NEVER;
});

export const optionalBsDateInput = z.union([z.literal('').transform(() => null), bsDateInput]).nullable().default(null);

export const bsMonthInput = z.coerce.number().transform((value, context): BsMonth => {
  try {
    return bsMonth(value);
  } catch {
    context.addIssue({ code: 'custom', message: 'Choose a month.' });
    return z.NEVER;
  }
});

export const rupeesInput = z.string().transform((text, context): Paisa => {
  const amount = parseRupees(text);
  if (amount !== null) return amount;
  context.addIssue({ code: 'custom', message: 'Enter an amount such as 1200.' });
  return z.NEVER;
});

export const positiveRupeesInput = rupeesInput.refine((amount) => amount > 0, 'Enter an amount above zero.');

export const checkboxInput = z
  .union([z.literal('on'), z.literal('true'), z.boolean()])
  .optional()
  .transform((value) => value === true || value === 'on' || value === 'true');

export const optionalIdInput = z.union([z.literal('').transform(() => null), idInput]).nullable().default(null);
