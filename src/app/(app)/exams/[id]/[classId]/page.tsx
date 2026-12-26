import type { Metadata } from 'next';
import { PrintReportCards } from '@/features/exams/components/print-report-cards';
import { classReportCards } from '@/features/exams/queries';
import { hundredthsText } from '@/features/exams/rules';
import { letterhead } from '@/features/school/queries';
import { pageId, requirePage } from '@/shared/access/session';
import { ScoreRing } from '@/shared/charts/score-ring';
import { DataTable } from '@/shared/layout/data-table';
import { Card } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Report cards' };

export default async function ReportCardsPage({ params }: { params: Promise<{ id: string; classId: string }> }) {
  const actor = await requirePage('results.publish');
  const { id, classId } = await params;
  const [rows, school] = await Promise.all([classReportCards(actor, pageId(id), pageId(classId)), letterhead()]);
  const cards = rows.map((row) => row.content);
  const [first] = cards;
  return (
    <Page>
      <PageHeader
        back={{ href: `/exams/${id}`, label: 'Exam term' }}
        title="Report cards"
        note={first ? `${first.termName}, ${first.bsYear}` : 'Nothing is published for this class yet.'}
        actions={cards.length > 0 && <PrintReportCards school={school} cards={cards} label={`Print all ${cards.length}`} variant="accent" />}
      />
      <Card>
        <DataTable
          rows={cards}
          rowKey={(card) => card.studentCode}
          empty="Publish the results first."
          columns={[
            {
              head: 'Student',
              cell: (card) => (
                <span className="flex items-center gap-3">
                  <ScoreRing value={card.percentHundredths} max={10_000} />
                  <span>
                    <span className="block">{card.studentName}</span>
                    <span className="block text-sm text-muted-foreground">
                      {card.className}, roll {card.rollNumber}
                    </span>
                  </span>
                </span>
              ),
            },
            { head: 'Percent', cell: (card) => hundredthsText(card.percentHundredths), numeric: true, wide: true },
            { head: 'Grade', cell: (card) => card.grade },
            { head: 'GPA', cell: (card) => (card.gpaHundredths === null ? '' : hundredthsText(card.gpaHundredths)), numeric: true, wide: true },
            { head: 'Rank', cell: (card) => card.rank, numeric: true },
            { head: 'Print', cell: (card) => <PrintReportCards school={school} cards={[card]} label="Print" size="sm" />, numeric: true },
          ]}
        />
      </Card>
    </Page>
  );
}
