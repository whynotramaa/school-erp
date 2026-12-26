import { z } from 'zod';
import { emailInput, nameInput } from '@/shared/input';

export const passwordInput = z.string().min(10, 'Use 10 characters or more.').max(128);

export const accountInput = z.object({
  name: nameInput,
  email: emailInput,
  role: z.enum(['admin', 'accountant']),
});

export const disableInput = z.object({ userId: z.string().min(1), disabled: z.boolean() });
export const resetInput = z.object({ userId: z.string().min(1) });

export const changePasswordInput = z
  .object({ currentPassword: z.string().min(1, 'Enter your current password.'), newPassword: passwordInput, repeat: z.string() })
  .refine((input) => input.newPassword === input.repeat, { path: ['repeat'], message: 'The passwords do not match.' })
  .refine((input) => input.newPassword !== input.currentPassword, {
    path: ['newPassword'],
    message: 'Choose a different password.',
  });

export const signInInput = z.object({
  name: z.string().trim().toLowerCase().min(1, 'Enter your email or Teacher ID.').max(200),
  password: z.string().min(1, 'Enter your password.').max(128),
});

export const forgotPasswordInput = z.object({ email: emailInput });

export const resetPasswordInput = z
  .object({ token: z.string().min(10), newPassword: passwordInput, repeat: z.string() })
  .refine((input) => input.newPassword === input.repeat, { path: ['repeat'], message: 'The passwords do not match.' });
