import { z } from 'zod';
import { bsDateInput, bsMonthInput, checkboxInput, idInput, nameInput, optionalBsDateInput, optionalIdInput, positiveRupeesInput, textInput } from '@/shared/input';
import { dayParts, payDecisions } from './tables';

export const staffInput = z.object({
  name: nameInput,
  position: nameInput,
  phone: textInput,
  monthlySalary: positiveRupeesInput,
  startedOn: bsDateInput,
  teacherAccount: checkboxInput,
});

export const updateStaffInput = staffInput
  .omit({ teacherAccount: true })
  .extend({ staffId: idInput, endedOn: optionalBsDateInput });

export const assignmentInput = z.object({ staffId: idInput, sectionId: idInput, subjectId: optionalIdInput });
export const removeAssignmentInput = z.object({ assignmentId: idInput });
export const staffIdInput = z.object({ staffId: idInput });
export const scanInput = z.object({ token: z.string().trim().min(20, 'This is not a staff card.') });

export const decideDaysInput = z.object({
  staffId: idInput.optional(),
  month: bsMonthInput,
  payDecision: z.enum(['paid', 'unpaid'], 'Choose paid or unpaid.'),
});

const timeInput = z.union([z.literal(''), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a time.')]).default('');

export const staffDayInput = z
  .object({
    staffId: idInput,
    date: bsDateInput,
    dayPart: z.enum(dayParts),
    payDecision: z.enum(payDecisions),
    arrivedAt: timeInput,
    departedAt: timeInput,
    note: textInput,
  })
  .refine((day) => !day.arrivedAt || !day.departedAt || day.arrivedAt <= day.departedAt, {
    path: ['departedAt'],
    message: 'Departure must be after arrival.',
  });
