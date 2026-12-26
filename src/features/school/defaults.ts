import type { GradeBand } from './tables';

export const defaultGradeBands: GradeBand[] = [
  { grade: 'A+', minimumPercent: 90, point: 4 },
  { grade: 'A', minimumPercent: 80, point: 3.6 },
  { grade: 'B+', minimumPercent: 70, point: 3.2 },
  { grade: 'B', minimumPercent: 60, point: 2.8 },
  { grade: 'C+', minimumPercent: 50, point: 2.4 },
  { grade: 'C', minimumPercent: 40, point: 2 },
  { grade: 'D', minimumPercent: 35, point: 1.6 },
];

export const defaultSchool = {
  schoolName: 'Kyambridge Potential Pathsala',
  address: 'Hanspur-2, Baghchauda, Dhanusha',
};
