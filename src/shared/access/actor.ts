export const roles = ['admin', 'accountant', 'teacher', 'parent'] as const;
export type Role = (typeof roles)[number];

export type Actor =
  | { role: 'admin'; userId: string }
  | { role: 'accountant'; userId: string }
  | { role: 'teacher'; userId: string; staffId: string }
  | { role: 'parent'; userId: string; familyIds: readonly string[] };
