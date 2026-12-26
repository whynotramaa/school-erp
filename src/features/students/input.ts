import { z } from 'zod';
import {
  bsDateInput,
  checkboxInput,
  emailInput,
  idInput,
  nameInput,
  optionalBsDateInput,
  reasonInput,
  textInput,
} from '@/shared/input';

export const studentStatuses = ['active', 'left', 'graduated'] as const;

const optionalEmail = z.union([z.literal(''), emailInput]).default('');
const rollNumber = z.coerce.number('Enter a roll number.').int().min(1, 'Enter a roll number.').max(999);

export const profileInput = z.object({
  name: nameInput,
  fatherName: nameInput,
  motherName: nameInput,
  phone: textInput,
  address: textInput,
  birthDate: optionalBsDateInput,
});

export const admitInput = profileInput.extend({
  admittedOn: bsDateInput,
  sectionId: idInput,
  rollNumber,
  usesTransport: checkboxInput,
  chargeAdmission: checkboxInput,
  fatherEmail: optionalEmail,
  motherEmail: optionalEmail,
});

export const updateProfileInput = profileInput.extend({ studentId: idInput });

export const enrollmentInput = z.object({
  studentId: idInput,
  sectionId: idInput,
  rollNumber,
  usesTransport: checkboxInput,
});

export const leaveInput = z.object({ studentId: idInput, leftOn: bsDateInput, reason: reasonInput });

export const importColumns = [
  'name',
  'father_name',
  'mother_name',
  'class',
  'section',
  'roll_number',
  'birth_date_bs',
  'admitted_on_bs',
  'phone',
  'address',
  'father_email',
  'mother_email',
  'transport',
] as const;

export type ImportColumn = (typeof importColumns)[number];

const transportInput = z
  .string()
  .trim()
  .toLowerCase()
  .refine((text) => ['', 'yes', 'no'].includes(text), 'Use yes or no.')
  .transform((text) => text === 'yes');

export const importRowInput = z.object({
  name: nameInput,
  father_name: nameInput,
  mother_name: nameInput,
  class: nameInput,
  section: nameInput,
  roll_number: rollNumber,
  birth_date_bs: optionalBsDateInput,
  admitted_on_bs: bsDateInput,
  phone: textInput,
  address: textInput,
  father_email: optionalEmail,
  mother_email: optionalEmail,
  transport: transportInput,
});

export const importInput = z.object({
  rows: z.array(z.record(z.string(), z.string())).min(1, 'The file has no rows.').max(2000, 'Import 2,000 rows or fewer.'),
});

export const promoteInput = z.object({
  fromSectionId: idInput,
  toSectionId: z.union([idInput, z.literal('graduate')]),
  studentIds: z.array(idInput).min(1, 'Choose at least one student.'),
});
