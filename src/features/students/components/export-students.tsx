'use client';

import { useState } from 'react';
import { exportStudentRows } from '@/features/students/actions';
import { importColumns } from '@/features/students/input';
import { callAction } from '@/shared/forms/use-action';
import { writeSheet, type SheetFormat } from '@/shared/spreadsheet';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import { Menu, MenuItem } from '@/shared/ui/menu';
import { toast } from '@/shared/ui/toast';

const formats: readonly { format: SheetFormat; label: string }[] = [
  { format: 'xlsx', label: 'Excel, .xlsx' },
  { format: 'csv', label: 'Plain text, .csv' },
];

export function ExportStudents() {
  const [busy, setBusy] = useState(false);
  const download = async (format: SheetFormat) => {
    setBusy(true);
    const result = await callAction(() => exportStudentRows({}));
    if (result.ok) await writeSheet('kyambridge-students', ['student_id', ...importColumns], result.data, format);
    else toast(result.message, { type: 'error' });
    setBusy(false);
  };
  return (
    <Menu
      trigger={
        <Button variant="secondary" disabled={busy}>
          Export
          <Icon name="expand" />
        </Button>
      }
    >
      {formats.map(({ format, label }) => (
        <MenuItem key={format} icon="download" onSelect={() => void download(format)}>
          {label}
        </MenuItem>
      ))}
    </Menu>
  );
}
