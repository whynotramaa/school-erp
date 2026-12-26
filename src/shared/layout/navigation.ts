import type { Role } from '@/shared/access/actor';
import type { NavItem } from '@/shared/ui/nav-bar';

const home: NavItem = { href: '/', label: 'Home', icon: 'home' };
const device: NavItem = { href: '/me', label: 'My account', icon: 'account', last: true };

export const navigation: Record<Role, readonly NavItem[]> = {
  admin: [
    home,
    { href: '/students', label: 'Students', icon: 'students', group: 'School' },
    { href: '/attendance', label: 'Attendance', icon: 'attendance' },
    { href: '/exams', label: 'Exams', icon: 'exams' },
    { href: '/emails', label: 'Emails', icon: 'emails' },
    { href: '/fees', label: 'Fees', icon: 'fees', group: 'Money' },
    { href: '/expenses', label: 'Expenses', icon: 'expenses' },
    { href: '/reports', label: 'Reports', icon: 'reports' },
    { href: '/staff', label: 'Staff', icon: 'staff', group: 'Team' },
    { href: '/payroll', label: 'Payroll', icon: 'payroll' },
    { href: '/settings', label: 'Settings', icon: 'settings', last: true },
    { href: '/audit', label: 'Change history', icon: 'audit', last: true },
    device,
  ],
  accountant: [
    home,
    { href: '/fees', label: 'Fees', icon: 'fees' },
    { href: '/expenses', label: 'Expenses', icon: 'expenses' },
    { href: '/staff/scan', label: 'Staff check-in', icon: 'scan' },
    { href: '/reports', label: 'Reports', icon: 'reports' },
    device,
  ],
  teacher: [
    home,
    { href: '/attendance/take', label: 'Take attendance', icon: 'attendance' },
    { href: '/marks', label: 'Marks', icon: 'exams' },
    device,
  ],
  parent: [
    home,
    { href: '/family/fees', label: 'Fees', icon: 'fees' },
    { href: '/family/results', label: 'Report cards', icon: 'exams' },
    device,
  ],
};

export const currentItem = (items: readonly NavItem[], path: string): string =>
  items
    .filter((item) => path === item.href || (item.href !== '/' && path.startsWith(`${item.href}/`)))
    .toSorted((first, second) => second.href.length - first.href.length)[0]?.href ?? '';
