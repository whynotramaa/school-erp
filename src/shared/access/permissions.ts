import { DomainError } from '@/shared/errors';
import type { Actor, Role } from './actor';

export const permissions = {
  'accounts.manage': ['admin'],
  'attendance.correct': ['admin'],
  'attendance.take': ['admin', 'teacher'],
  'audit.view': ['admin'],
  'children.view': ['parent'],
  'emails.manage': ['admin'],
  'expenses.record': ['admin', 'accountant'],
  'expenses.void': ['admin'],
  'families.manage': ['admin'],
  'fees.charge': ['admin', 'accountant'],
  'fees.collect': ['admin', 'accountant'],
  'fees.invoice': ['admin', 'accountant'],
  'fees.rates': ['admin'],
  'fees.reverse': ['admin'],
  'marks.enter': ['admin', 'teacher'],
  'payroll.manage': ['admin'],
  'reports.daily': ['admin', 'accountant'],
  'reports.full': ['admin'],
  'results.publish': ['admin'],
  'settings.manage': ['admin'],
  'staff.manage': ['admin'],
  'staff.scan': ['admin', 'accountant'],
  'students.manage': ['admin'],
  'sync.review': ['admin'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof permissions;

export const roleCan = (role: Role, permission: Permission): boolean =>
  (permissions[permission] as readonly Role[]).includes(role);

export function requirePermission(actor: Actor, permission: Permission): void {
  if (!roleCan(actor.role, permission)) throw new DomainError('You do not have access to this.');
}
