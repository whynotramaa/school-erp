import type { Metadata } from 'next';
import { addSubject, addTerm } from '@/features/exams/actions';
import { listSubjects, listTerms } from '@/features/exams/queries';
import { currentYear } from '@/features/school/queries';
import { requirePage } from '@/shared/access/session';
import { formatDate } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable } from '@/shared/layout/data-table';
import { TextLink } from '@/shared/layout/text-link';
import { Card, CardBody, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Exams' };

export default async function ExamsPage() {
  const actor = await requirePage('results.publish');
  const [year, terms, subjects] = await Promise.all([currentYear(), listTerms(actor), listSubjects()]);
  return (
    <Page>
      <PageHeader title="Exams" note={year ? `School year ${year.bsYear}` : 'Add the current school year in Settings first.'} />
      <div className="grid gap-4">
        <Card>
          <CardHeader
            title="Exam terms"
            action={
              year && (
                <ActionDialog
                  trigger="Add a term"
                  size="sm"
                  title="Add an exam term"
                  description="Exam fees set in the fee table go on the next invoices."
                  action={addTerm}
                  fixed={{ yearId: year.id }}
                  fields={[
                    { name: 'name', label: 'Name', hint: 'Such as First term', wide: true },
                    { name: 'startsOn', label: 'First day, B.S.', kind: 'date' },
                    { name: 'endsOn', label: 'Last day, B.S.', kind: 'date' },
                  ]}
                  submit="Add term"
                />
              )
            }
          />
          <DataTable
            rows={terms}
            rowKey={(term) => term.id}
            empty="No terms this year."
            columns={[
              { head: 'Term', cell: (term) => <TextLink href={`/exams/${term.id}`}>{term.name}</TextLink> },
              { head: 'Starts', cell: (term) => formatDate(term.startsOn) },
              { head: 'Ends', cell: (term) => formatDate(term.endsOn), wide: true },
            ]}
          />
        </Card>
        <Card>
          <CardHeader
            title="Subjects"
            action={
              <ActionDialog
                trigger="Add a subject"
                size="sm"
                title="Add a subject"
                action={addSubject}
                fields={[{ name: 'name', label: 'Name', wide: true }]}
                submit="Add subject"
              />
            }
          />
          <CardBody>{subjects.map((subject) => subject.name).join(', ') || 'No subjects yet.'}</CardBody>
        </Card>
      </div>
    </Page>
  );
}
