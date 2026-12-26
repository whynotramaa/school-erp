import { z } from 'zod';
import { passwordInput } from '@/features/accounts/input';
import { emailInput, idInput, nameInput, reasonInput, textInput } from '@/shared/input';

export const decisionInput = z.object({ suggestionId: idInput, decision: z.enum(['confirmed', 'rejected']) });
export const linkInput = z.object({ studentId: idInput, familyId: idInput, reason: reasonInput });
export const unlinkInput = z.object({ studentId: idInput, reason: reasonInput });
export const guardianInput = z.object({ familyId: idInput, name: nameInput, email: emailInput, phone: textInput });
export const guardianIdInput = z.object({ guardianId: idInput });

export const acceptInviteInput = z
  .object({ token: z.string().min(20), password: passwordInput, repeat: z.string() })
  .refine((input) => input.password === input.repeat, { path: ['repeat'], message: 'The passwords do not match.' });
