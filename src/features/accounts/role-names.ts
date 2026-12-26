import type { Role } from '@/shared/access/actor';

export const roleNames: Record<Role, string> = {
  admin: 'Principal or Admin',
  accountant: 'Accountant or Receptionist',
  teacher: 'Teacher',
  parent: 'Parent',
};
