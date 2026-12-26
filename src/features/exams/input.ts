import { z } from 'zod';
import { bsDateInput, idInput, nameInput, optionalIdInput, reasonInput } from '@/shared/input';
import { markComponents } from './tables';

const wholeMark = z.coerce.number('Enter a number.').int().min(0).max(1000);

export const termInput = z
  .object({ yearId: idInput, name: nameInput, startsOn: bsDateInput, endsOn: bsDateInput })
  .refine((term) => term.startsOn <= term.endsOn, { path: ['endsOn'], message: 'The end must be after the start.' });

export const subjectInput = z.object({ name: nameInput });

export const examSubjectInput = z.object({
  termId: idInput,
  classId: idInput,
  subjectId: idInput,
  theoryFull: wholeMark.min(1, 'Enter the full marks.'),
  theoryPass: wholeMark,
  practicalFull: wholeMark,
  practicalPass: wholeMark,
});

export const copySubjectsInput = z.object({
  termId: idInput,
  source: z.string().regex(/^(term|class):[0-9a-f-]{36}$/, 'Choose where to copy from.'),
  classId: optionalIdInput,
});

export const removeExamSubjectInput = z.object({ examSubjectId: idInput });

export const marksInput = z.object({
  examSubjectId: idInput,
  sectionId: idInput,
  submit: z.boolean(),
  entries: z
    .array(z.object({ studentId: idInput, theory: z.string().max(10), practical: z.string().max(10) }))
    .min(1)
    .max(200),
});

export const sheetInput = z.object({ examSubjectId: idInput, sectionId: idInput });
export const publishInput = z.object({ termId: idInput, classId: idInput });

export const correctMarkInput = z.object({
  examSubjectId: idInput,
  studentId: idInput,
  component: z.enum(markComponents),
  value: z.string().trim().min(1, 'Enter a mark or AB.').max(10),
  reason: reasonInput,
});
