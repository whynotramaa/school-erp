import { SubNav, type SubNavItem } from './sub-nav';

const studentPages: SubNavItem[] = [
  { href: '/students', label: 'Students' },
  { href: '/families', label: 'Sibling matches' },
  { href: '/students/cards', label: 'ID cards' },
  { href: '/students/import', label: 'Import' },
  { href: '/students/promote', label: 'Move up a year' },
];

const feePages: SubNavItem[] = [
  { href: '/fees', label: 'Dues' },
  { href: '/fees/receipts', label: 'Receipts' },
  { href: '/fees/invoices', label: 'Invoices' },
  { href: '/fees/charges', label: 'One-off charges' },
];

const feeRulePages: SubNavItem[] = [
  { href: '/fees/rates', label: 'Fee table' },
  { href: '/fees/opening', label: 'Opening balances' },
];

const settingsPages: SubNavItem[] = [
  { href: '/settings', label: 'School' },
  { href: '/settings/classes', label: 'Classes' },
  { href: '/settings/holidays', label: 'Holidays' },
  { href: '/settings/grades', label: 'Grades' },
  { href: '/settings/accounts', label: 'Accounts' },
];

export const StudentsNav = () => <SubNav label="Students" items={studentPages} />;
export const FeesNav = ({ rules }: { rules: boolean }) => <SubNav label="Fees" items={rules ? [...feePages, ...feeRulePages] : feePages} />;
export const SettingsNav = () => <SubNav label="Settings" items={settingsPages} />;
