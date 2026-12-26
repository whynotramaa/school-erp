import type { Metadata } from 'next';
import { SheetStatus } from '@/features/exams/components/sheet-status';
import { myMarkSheets } from '@/features/exams/queries';
import { requirePage } from '@/shared/access/session';
import { DataTable } from '@/shared/layout/data-table';
import { TextLink } from '@/shared/layout/text-link';
import { Card } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Marks' };

export default async function MarksPage() {
  const actor = await requirePage('marks.enter');
  const sheets = await myMarkSheets(actor);
  return (
    <Page>
      <PageHeader title="Marks" note="Your subjects this year. Save a draft as often as you like, then submit once." />
      <Card>
        <DataTable
          rows={sheets}
          rowKey={(sheet) => `${sheet.examSubjectId}${sheet.sectionId}`}
          empty="No exam has a subject of yours yet."
          columns={[
            {
              head: 'Mark sheet',
              cell: (sheet) => (
                <>
                  <TextLink href={`/marks/${sheet.examSubjectId}/${sheet.sectionId}`}>
                    {sheet.subjectName}, {sheet.label}
                  </TextLink>
                  <span className="block text-sm text-muted-foreground">{sheet.termName}</span>
                </>
              ),
            },
            { head: 'Status', cell: (sheet) => <SheetStatus status={sheet.status} />, numeric: true },
          ]}
        />
      </Card>
    </Page>
  );
}
