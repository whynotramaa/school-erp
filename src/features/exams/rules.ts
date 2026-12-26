import type { GradeBand } from '@/features/school/tables';

export type Mark = { kind: 'absent' } | { kind: 'scored'; hundredths: number };
export type ComponentResult = { obtained: Mark; full: number; pass: number };

export const notGraded = 'NG';

export function parseMark(text: string, full: number): Mark | 'empty' | 'invalid' {
  const value = text.trim().toLowerCase();
  if (value === '') return 'empty';
  if (value === 'ab' || value === 'absent') return { kind: 'absent' };
  const match = /^(\d{1,4})(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) return 'invalid';
  const hundredths = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return hundredths <= full * 100 ? { kind: 'scored', hundredths } : 'invalid';
}

export const markText = (mark: Mark): string => (mark.kind === 'absent' ? 'AB' : String(mark.hundredths / 100));

export const hundredthsText = (value: number): string => (value / 100).toFixed(2);

const scoreOf = (mark: Mark): number => (mark.kind === 'scored' ? mark.hundredths : 0);

export function gradeFor(hundredths: number, full: number, bands: readonly GradeBand[]): GradeBand | null {
  return (
    bands
      .toSorted((first, second) => second.minimumPercent - first.minimumPercent)
      .find((band) => hundredths >= band.minimumPercent * full) ?? null
  );
}

const passed = ({ obtained, pass }: ComponentResult): boolean =>
  obtained.kind === 'scored' && obtained.hundredths >= pass * 100;

export type SubjectResult = {
  obtained: number;
  full: number;
  grade: string;
  point: number | null;
  missed: boolean;
};

export function gradeSubject(
  theory: ComponentResult,
  practical: ComponentResult | null,
  bands: readonly GradeBand[],
): SubjectResult {
  const parts = practical ? [theory, practical] : [theory];
  const obtained = parts.reduce((total, part) => total + scoreOf(part.obtained), 0);
  const full = parts.reduce((total, part) => total + part.full, 0);
  const band = parts.every(passed) ? gradeFor(obtained, full, bands) : null;
  return {
    obtained,
    full,
    grade: band?.grade ?? notGraded,
    point: band?.point ?? null,
    missed: parts.some((part) => part.obtained.kind === 'absent'),
  };
}

export type OverallResult = {
  obtained: number;
  full: number;
  percentHundredths: number;
  grade: string;
  gpaHundredths: number | null;
  ranked: boolean;
};

export function overallResult(subjects: readonly SubjectResult[], bands: readonly GradeBand[]): OverallResult {
  const obtained = subjects.reduce((total, subject) => total + subject.obtained, 0);
  const full = subjects.reduce((total, subject) => total + subject.full, 0);
  const points = subjects.map((subject) => subject.point);
  const graded = points.length > 0 && points.every((point) => point !== null);
  const tenths = points.reduce<number>((total, point) => total + Math.round((point ?? 0) * 10), 0);
  return {
    obtained,
    full,
    percentHundredths: full === 0 ? 0 : Math.floor((obtained * 100) / full),
    grade: graded ? (gradeFor(obtained, full, bands)?.grade ?? notGraded) : notGraded,
    gpaHundredths: graded ? Math.round((tenths * 10) / points.length) : null,
    ranked: graded && !subjects.some((subject) => subject.missed),
  };
}

export function rankByTotal(
  results: readonly { studentId: string; obtained: number; ranked: boolean }[],
): Map<string, number> {
  const ranked = results.filter((result) => result.ranked);
  return new Map(
    ranked.map((result) => [
      result.studentId,
      1 + ranked.filter((other) => other.obtained > result.obtained).length,
    ]),
  );
}
