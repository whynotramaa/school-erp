import type { FieldSpec } from '@/shared/forms/fields';

export const newPasswordFields = (name: string): FieldSpec[] => [
  { name, label: 'New password', kind: 'newPassword', hint: '10 characters or more', wide: true },
  { name: 'repeat', label: 'New password again', kind: 'newPassword', wide: true },
];
