'use client';

import { TakeAttendance } from '@/features/attendance/components/take-attendance';
import { OfflineShell } from '@/shared/offline/offline-shell';

export default function TakeAttendancePage() {
  return (
    <OfflineShell permission="attendance.take" title="Take attendance">
      {(device) => <TakeAttendance {...device} />}
    </OfflineShell>
  );
}
