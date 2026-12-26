import { z } from 'zod';
import { bsDateInput, idInput, nameInput, textInput } from '@/shared/input';

export const yearInput = z.object({ bsYear: z.coerce.number().int().min(2080, 'Enter a B.S. year.').max(2088) });
export const classInput = z.object({ name: nameInput, position: z.coerce.number().int().min(1).max(50) });
export const sectionInput = z.object({ yearId: idInput, classId: idInput, name: nameInput });
export const holidayInput = z.object({ date: bsDateInput, name: nameInput });
export const removeHolidayInput = z.object({ id: idInput });

export const settingsInput = z.object({
  schoolName: nameInput,
  address: nameInput,
  phone: textInput,
  email: z.union([z.literal(''), z.email('Enter a valid email.')]),
  weeklyHoliday: z.coerce.number().int().min(0).max(6),
  paidLeaveDays: z.coerce.number().int().min(0).max(365),
});

export const gradeBandsInput = z.object({
  bands: z
    .array(
      z.object({
        grade: nameInput,
        minimumPercent: z.coerce.number().int().min(0).max(100),
        point: z.coerce.number().min(0).max(4).multipleOf(0.1, 'Use one decimal place.'),
      }),
    )
    .min(1)
    .refine((bands) => new Set(bands.map((band) => band.minimumPercent)).size === bands.length, 'Each band needs its own minimum.'),
});
