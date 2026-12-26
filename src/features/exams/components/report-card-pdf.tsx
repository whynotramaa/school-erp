import { Document, Page, Text, View } from '@react-pdf/renderer';
import type { ReportCardContent } from '@/features/exams/report-card';
import { hundredthsText, markText } from '@/features/exams/rules';
import { paper, SchoolHeader, type Letterhead } from '@/shared/print/letterhead';
import { paperWidths, TicketPart } from '@/shared/print/ticket-pdf';

const cells = [
  { head: 'Subject', width: '30%' },
  { head: 'Full', width: '11%' },
  { head: 'Theory', width: '13%' },
  { head: 'Practical', width: '16%' },
  { head: 'Total', width: '11%' },
  { head: 'Grade', width: '10%' },
  { head: 'Point', width: '9%' },
] as const;

function Row({ values, strong = false, quiet = false, first = false }: { values: readonly string[]; strong?: boolean; quiet?: boolean; first?: boolean }) {
  return (
    <View wrap={false} style={[first ? {} : paper.rule, quiet ? paper.quiet : {}, { flexDirection: 'row', paddingVertical: 6 }]}>
      {cells.map((cell, index) => (
        <Text key={cell.head} style={[{ width: cell.width, textAlign: index === 0 ? 'left' : 'right' }, strong ? paper.strong : {}]}>
          {values[index]}
        </Text>
      ))}
    </View>
  );
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <View style={{ width: '33%', gap: 2, marginBottom: 12 }}>
    <Text style={paper.quiet}>{label}</Text>
    <Text style={paper.strong}>{value}</Text>
  </View>
);

const Result = ({ label, value }: { label: string; value: string }) => (
  <View style={paper.label}>
    <Text style={paper.quiet}>{label}</Text>
    <Text style={[paper.strong, { fontSize: 20, lineHeight: 1.25 }]}>{value}</Text>
  </View>
);

const part = { width: paperWidths.A4 - 80, padding: 22 };

export function ReportCardPdf({ school, cards }: { school: Letterhead; cards: readonly ReportCardContent[] }) {
  return (
    <Document title={cards.length === 1 ? `Report card, ${cards[0]?.studentName}` : 'Report cards'} language="en">
      {cards.map((card) => (
        <Page key={card.studentCode} size="A4" style={[paper.page, { padding: 40, fontSize: 9.5 }]}>
          <TicketPart {...part} place="top">
            <SchoolHeader school={school} size={11} document="Report card" />
            <View style={[paper.well, paper.row, { marginTop: 18, padding: 14 }]}>
              <Result label="Percentage" value={`${hundredthsText(card.percentHundredths)}%`} />
              <Result label="Grade" value={card.grade} />
              <Result label="GPA" value={card.gpaHundredths === null ? 'Not graded' : hundredthsText(card.gpaHundredths)} />
            </View>
          </TicketPart>
          <TicketPart {...part}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingTop: 8 }}>
              <Fact label="Student" value={card.studentName} />
              <Fact label="Student ID" value={card.studentCode} />
              <Fact label="Class" value={`${card.className}, roll ${card.rollNumber}`} />
              <Fact label="Exam" value={`${card.termName}, ${card.bsYear}`} />
              <Fact label="Rank in class" value={card.rank === null ? 'Not ranked' : `${card.rank} of ${card.rankedStudents}`} />
              <Fact label="Attendance" value={`${card.attendance.present} of ${card.attendance.total} days`} />
            </View>
          </TicketPart>
          <TicketPart {...part} wrap={card.subjects.length > 15}>
            <Row first quiet values={cells.map((cell) => cell.head)} />
            {card.subjects.map((subject) => (
              <Row
                key={subject.name}
                values={[
                  subject.name,
                  String(subject.full),
                  markText(subject.theory.obtained),
                  subject.practical ? markText(subject.practical.obtained) : '-',
                  String(subject.obtained / 100),
                  subject.grade,
                  subject.point === null ? '-' : subject.point.toFixed(1),
                ]}
              />
            ))}
            <Row strong values={['Total', String(card.full), '', '', String(card.obtained / 100), card.grade, '']} />
            <Text style={[paper.quiet, { fontSize: 8.5, paddingVertical: 6 }]}>AB means absent. NG means not graded.</Text>
          </TicketPart>
          <TicketPart {...part} place="bottom">
            <View style={[paper.row, { marginTop: 48 }]}>
              {['Class teacher', 'Principal', 'Parent'].map((person) => (
                <Text key={person} style={[paper.rule, { width: '28%', paddingTop: 6, textAlign: 'center' }]}>
                  {person}
                </Text>
              ))}
            </View>
          </TicketPart>
        </Page>
      ))}
    </Document>
  );
}
