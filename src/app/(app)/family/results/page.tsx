import type { Metadata } from 'next';
import { PrintReportCards } from '@/features/exams/components/print-report-cards';
import { ownReportCards } from '@/features/exams/queries';
import { hundredthsText, markText } from '@/features/exams/rules';
import { letterhead } from '@/features/school/queries';
import { requirePage } from '@/shared/access/session';
import { ScoreRing } from '@/shared/charts/score-ring';
import { DataTable } from '@/shared/layout/data-table';
import { Ticket, TicketLines, TicketPart } from '@/shared/print/ticket';
import { Card } from '@/shared/ui/card';
import { Empty } from '@/shared/ui/empty';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Report cards' };

export default async function ResultsPage() {
  const actor = await requirePage('children.view');
  const [cards, school] = await Promise.all([ownReportCards(actor), letterhead()]);
  return (
    <Page>
      <PageHeader title="Report cards" />
      <div className="grid gap-4">
        {cards.length === 0 && (
          <Card>
            <Empty title="No results yet">A report card appears here when the school publishes an exam.</Empty>
          </Card>
        )}
        {cards.map(({ id, content }) => (
          <Ticket key={id} wide>
            <TicketPart first>
              <div className="flex flex-wrap items-start justify-between gap-3 pt-2">
                <div>
                  <h2 className="font-medium">
                    {content.studentName}, {content.termName}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {content.className}, {content.bsYear}
                  </p>
                </div>
                <PrintReportCards school={school} cards={[content]} label="Print" size="sm" />
              </div>
              <dl className="grid grid-cols-3 gap-4 pt-5">
                {[
                  { label: 'Percentage', value: `${hundredthsText(content.percentHundredths)}%` },
                  { label: 'Grade', value: content.grade },
                  { label: 'GPA', value: content.gpaHundredths === null ? 'None' : hundredthsText(content.gpaHundredths) },
                ].map((result) => (
                  <div key={result.label}>
                    <dt className="text-xs text-muted-foreground">{result.label}</dt>
                    <dd className="text-lg font-medium">{result.value}</dd>
                  </div>
                ))}
              </dl>
            </TicketPart>
            <TicketPart flush>
              <DataTable
                rows={content.subjects}
                rowKey={(subject) => subject.name}
                empty=""
                columns={[
                  { head: 'Subject', cell: (subject) => (
                      <span className="flex items-center gap-3">
                        <ScoreRing value={subject.obtained / 100} max={subject.full} />
                        {subject.name}
                      </span>
                    ),
                    total: 'Total' },
                  { head: 'Theory', cell: (subject) => markText(subject.theory.obtained), numeric: true, wide: true },
                  { head: 'Practical', cell: (subject) => subject.practical && markText(subject.practical.obtained), numeric: true, wide: true },
                  {
                    head: 'Marks',
                    cell: (subject) => `${subject.obtained / 100} of ${subject.full}`,
                    numeric: true,
                    total: `${content.obtained / 100} of ${content.full}`,
                  },
                  { head: 'Grade', cell: (subject) => subject.grade, total: content.grade },
                ]}
              />
            </TicketPart>
            <TicketPart>
              <TicketLines
                rows={[
                  { label: 'Rank in class', value: content.rank === null ? 'Not ranked' : `${content.rank} of ${content.rankedStudents}` },
                  { label: 'Attendance', value: `${content.attendance.present} of ${content.attendance.total} days` },
                ]}
              />
            </TicketPart>
          </Ticket>
        ))}
      </div>
    </Page>
  );
}
