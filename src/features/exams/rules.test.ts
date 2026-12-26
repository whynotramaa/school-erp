import { describe, expect, it } from 'vitest';
import { defaultGradeBands as bands } from '@/features/school/defaults';
import { gradeFor, gradeSubject, overallResult, parseMark, rankByTotal } from './rules';

const scored = (value: number, full = 100, pass = 35) => ({
  obtained: { kind: 'scored', hundredths: value * 100 } as const,
  full,
  pass,
});
const absent = { obtained: { kind: 'absent' } as const, full: 100, pass: 35 };

describe('grades', () => {
  it.each([
    [100, 'A+'],
    [90, 'A+'],
    [89.99, 'A'],
    [80, 'A'],
    [79.99, 'B+'],
    [70, 'B+'],
    [69.99, 'B'],
    [60, 'B'],
    [59.99, 'C+'],
    [50, 'C+'],
    [49.99, 'C'],
    [40, 'C'],
    [39.99, 'D'],
    [35, 'D'],
  ])('%f%% is %s', (percent, grade) => {
    expect(gradeFor(Math.round(percent * 100), 100, bands)?.grade).toBe(grade);
  });

  it('gives no grade below 35', () => {
    expect(gradeFor(3499, 100, bands)).toBeNull();
  });
});

describe('subjects', () => {
  it('fails a subject when one part is below its pass mark', () => {
    expect(gradeSubject(scored(70, 75, 27), scored(5, 25, 10), bands).grade).toBe('NG');
  });

  it('treats absent and zero differently', () => {
    expect(gradeSubject(absent, null, bands)).toMatchObject({ grade: 'NG', missed: true });
    expect(gradeSubject(scored(0), null, bands)).toMatchObject({ grade: 'NG', missed: false });
  });
});

describe('overall', () => {
  it('averages grade points', () => {
    const result = overallResult([gradeSubject(scored(95), null, bands), gradeSubject(scored(85), null, bands)], bands);
    expect(result).toMatchObject({ gpaHundredths: 380, percentHundredths: 9000, grade: 'A+', ranked: true });
  });

  it('gives no GPA or rank with an NG', () => {
    const result = overallResult([gradeSubject(scored(95), null, bands), gradeSubject(scored(10), null, bands)], bands);
    expect(result).toMatchObject({ gpaHundredths: null, grade: 'NG', ranked: false });
  });
});

it('shares a rank for equal totals and skips the next', () => {
  const ranks = rankByTotal([
    { studentId: 'a', obtained: 500, ranked: true },
    { studentId: 'b', obtained: 500, ranked: true },
    { studentId: 'c', obtained: 400, ranked: true },
    { studentId: 'd', obtained: 900, ranked: false },
  ]);
  expect([...ranks]).toEqual([
    ['a', 1],
    ['b', 1],
    ['c', 3],
  ]);
});

it('reads marks typed by a teacher', () => {
  expect(parseMark('0', 100)).toEqual({ kind: 'scored', hundredths: 0 });
  expect(parseMark('AB', 100)).toEqual({ kind: 'absent' });
  expect(parseMark('45.5', 100)).toEqual({ kind: 'scored', hundredths: 4550 });
  expect(parseMark('', 100)).toBe('empty');
  expect(parseMark('101', 100)).toBe('invalid');
});
