import { bsText, type AdDate } from '@/shared/calendar';
import type { FieldSpec, Option } from '@/shared/forms/fields';

type Profile = { name: string; fatherName: string; motherName: string; phone: string; address: string; birthDate: AdDate | null };

export const profileFields = (profile?: Profile): FieldSpec[] => [
  { name: 'name', label: 'Student name', value: profile?.name ?? '' },
  {
    name: 'birthDate',
    optional: true,
    label: 'Date of birth, B.S.',
    kind: 'date',
    value: profile?.birthDate ? bsText(profile.birthDate) : '',
    hint: 'Needed for the sibling waiver',
  },
  { name: 'fatherName', label: 'Father’s name', value: profile?.fatherName ?? '' },
  { name: 'motherName', label: 'Mother’s name', value: profile?.motherName ?? '' },
  { name: 'phone', optional: true, label: 'Phone', kind: 'tel', value: profile?.phone ?? '' },
  { name: 'address', optional: true, label: 'Address', value: profile?.address ?? '' },
];

export const placeFields = (
  sections: readonly { id: string; label: string }[],
  place?: { sectionId: string; rollNumber: number; usesTransport: boolean },
  nextRolls: Readonly<Record<string, number>> = {},
): FieldSpec[] => [
  { name: 'sectionId', label: 'Class and section', kind: 'select', blank: 'Choose a class', options: sectionOptions(sections), value: place?.sectionId ?? '', fills: { name: 'rollNumber', values: nextRolls } },
  { name: 'rollNumber', label: 'Roll number', kind: 'number', value: place?.rollNumber ?? '' },
  { name: 'usesTransport', label: 'Uses school transport', kind: 'checkbox', value: place?.usesTransport ?? false },
];

export const sectionOptions = (sections: readonly { id: string; label: string }[]): Option[] =>
  sections.map((section) => ({ value: section.id, label: section.label }));
