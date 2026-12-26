import type { Metadata } from 'next';
import { importStudents, previewImport } from '@/features/students/actions';
import { importColumns } from '@/features/students/input';
import { requirePage } from '@/shared/access/session';
import { StudentsNav } from '@/shared/layout/sections-nav';
import { SheetImport } from '@/shared/spreadsheet/sheet-import';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Import students' };

export default async function ImportPage() {
  await requirePage('students.manage');
  return (
    <Page>
      <PageHeader title="Import students" note="Dates are B.S., such as 2075-04-12. Transport is yes or no. Classes and sections must already be in Settings." />
      <StudentsNav />
      <SheetImport
        columns={importColumns}
        templateName="kyambridge-student-import"
        preview={previewImport}
        save={importStudents}
        submit="Import the ready rows"
      />
    </Page>
  );
}
