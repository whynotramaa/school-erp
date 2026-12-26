import type { ComponentResult } from './rules';

export type ReportCardSubject = {
  name: string;
  theory: ComponentResult;
  practical: ComponentResult | null;
  obtained: number;
  full: number;
  grade: string;
  point: number | null;
};

export type ReportCardContent = {
  studentCode: string;
  studentName: string;
  className: string;
  rollNumber: number;
  termName: string;
  bsYear: number;
  subjects: ReportCardSubject[];
  obtained: number;
  full: number;
  percentHundredths: number;
  grade: string;
  gpaHundredths: number | null;
  rank: number | null;
  rankedStudents: number;
  attendance: { present: number; total: number };
};
