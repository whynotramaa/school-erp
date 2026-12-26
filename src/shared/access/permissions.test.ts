import { describe, expect, it } from 'vitest';
import { roles } from './actor';
import { permissions, roleCan, type Permission } from './permissions';

const expected: Record<Permission, string> = {
  'accounts.manage': 'admin',
  'attendance.correct': 'admin',
  'attendance.take': 'admin teacher',
  'audit.view': 'admin',
  'children.view': 'parent',
  'emails.manage': 'admin',
  'expenses.record': 'admin accountant',
  'expenses.void': 'admin',
  'families.manage': 'admin',
  'fees.charge': 'admin accountant',
  'fees.collect': 'admin accountant',
  'fees.invoice': 'admin accountant',
  'fees.rates': 'admin',
  'fees.reverse': 'admin',
  'marks.enter': 'admin teacher',
  'payroll.manage': 'admin',
  'reports.daily': 'admin accountant',
  'reports.full': 'admin',
  'results.publish': 'admin',
  'settings.manage': 'admin',
  'staff.manage': 'admin',
  'staff.scan': 'admin accountant',
  'students.manage': 'admin',
  'sync.review': 'admin',
};

describe('permissions', () => {
  for (const permission of Object.keys(permissions) as Permission[]) {
    it.each(roles)(`${permission} for %s`, (role) => {
      expect(roleCan(role, permission)).toBe(expected[permission].split(' ').includes(role));
    });
  }
});
