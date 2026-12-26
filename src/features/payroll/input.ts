import { z } from 'zod';
import { paymentModes } from '@/features/fees/tables';
import { bsDateInput, bsMonthInput, idInput, positiveRupeesInput, rupeesInput, textInput } from '@/shared/input';

export const runInput = z.object({ month: bsMonthInput });
export const runIdInput = z.object({ runId: idInput });
export const itemInput = z.object({
  runId: idInput,
  staffId: idInput,
  advanceRecovery: rupeesInput,
  otherDeduction: rupeesInput,
  otherNote: textInput,
});
export const payInput = z.object({ runId: idInput, paidOn: bsDateInput });
export const advanceInput = z.object({
  staffId: idInput,
  amount: positiveRupeesInput,
  paidOn: bsDateInput,
  mode: z.enum(paymentModes),
  note: textInput,
});
