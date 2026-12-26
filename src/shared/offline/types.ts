export type OfflineClasses = {
  userId: string;
  loadedAt: string;
  weeklyHoliday: number;
  holidays: { date: string; name: string }[];
  sections: {
    id: string;
    label: string;
    submittedDates: string[];
    students: { id: string; name: string; rollNumber: number }[];
  }[];
};

export type OfflineChild = { id: string; code: string; name: string; className: string; due: number };

export type OfflineFamilies = {
  userId: string;
  loadedAt: string;
  families: { id: string; name: string; phone: string; credit: number; children: OfflineChild[] }[];
};

export type AttendancePayload = {
  sectionId: string;
  date: string;
  marks: { studentId: string; status: 'present' | 'absent' }[];
};

export type PaymentPayload = {
  familyId: string;
  studentIds: string[];
  amount: number;
  mode: 'cash' | 'esewa' | 'khalti' | 'nmb_qr';
  reference: string;
  splits: { studentId: string; amount: number }[] | null;
};

type EntryBase = { v: 1; id: string; userId: string; recordedAt: string };

export type OfflineEntry =
  | (EntryBase & { kind: 'attendance'; payload: AttendancePayload })
  | (EntryBase & { kind: 'payment'; payload: PaymentPayload });

export type SyncResult = {
  outcome: 'applied' | 'needsReview' | 'rejected';
  message: string;
  reference: string | null;
};
