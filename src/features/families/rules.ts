export const normaliseName = (name: string): string => name.trim().replace(/\s+/g, ' ').toLowerCase();

export const parentKeyOf = (fatherName: string, motherName: string): string =>
  `${normaliseName(fatherName)}|${normaliseName(motherName)}`;

export const inviteLifetimeDays = 7;
