import { z } from 'zod';
import { adDateInput, checkboxInput, idInput, reasonInput } from '@/shared/input';
import { attendanceStatuses } from './tables';

export const attendanceInput = z.object({
  sectionId: idInput,
  date: adDateInput,
  marks: z
    .array(z.object({ studentId: idInput, status: z.enum(attendanceStatuses) }))
    .min(1)
    .max(200)
    .refine((marks) => new Set(marks.map((mark) => mark.studentId)).size === marks.length, 'A student is listed twice.'),
});

export type AttendanceInput = z.output<typeof attendanceInput>;

export const correctionInput = z.object({
  sessionId: idInput,
  studentId: idInput,
  status: z.enum(attendanceStatuses),
  reason: reasonInput,
  sendLate: checkboxInput,
});
