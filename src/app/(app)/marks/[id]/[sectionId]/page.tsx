import type { Metadata } from 'next';
import { correctMark, returnSheet } from '@/features/exams/actions';
import { MarksForm } from '@/features/exams/components/marks-form';
import { markText, type Mark } from '@/features/exams/rules';
import { getMarkSheet } from '@/features/exams/service';
import { sectionLabel } from '@/features/school/queries';
import { orNotFound, pageId, requirePage } from '@/shared/access/session';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable, type Column } from '@/shared/layout/data-table';
import { Alert } from '@/shared/ui/alert';
import { Card } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Mark sheet' };

type Sheet = Awaited<ReturnType<typeof getMarkSheet>>;
type Student = Sheet['students'][number];

const shown = (mark: Mark | null): string => (mark ? markText(mark) : '');

const correction = (sheet: Sheet): Column<Student> => ({
  head: 'Change',
  actions: true,
  cell: (student) => (
    <ActionDialog
      trigger="Correct"
      size="sm"
      title={`Correct a mark for ${student.name}`}
      {...(sheet.published ? { description: 'Results are published. Grades, ranks and report cards change at once.' } : {})}
      action={correctMark}
      fixed={{ examSubjectId: sheet.examSubject.id, studentId: student.id, ...(sheet.examSubject.practicalFull > 0 ? {} : { component: 'theory' }) }}
      fields={[
        ...(sheet.examSubject.practicalFull > 0
          ? [
              {
                name: 'component',
                label: 'Part',
                kind: 'select' as const,
                options: [
                  { value: 'theory', label: 'Theory' },
                  { value: 'practical', label: 'Practical' },
                ],
              },
            ]
          : []),
        { name: 'value', label: 'New mark', hint: 'A number, or AB for absent' },
        { name: 'reason', label: 'Reason', kind: 'longText' },
      ]}
      submit="Correct mark"
    />
  ),
});

export default async function MarkSheetPage({ params }: { params: Promise<{ id: string; sectionId: string }> }) {
  const actor = await requirePage('marks.enter');
  const { id, sectionId } = await params;
  const sheet = await orNotFound(getMarkSheet(actor, pageId(id), pageId(sectionId)));
  const { examSubject, students, status, published, subjectName, term } = sheet;
  const isAdmin = actor.role === 'admin';
  const submitted = status === 'submitted';
  return (
    <Page>
      <PageHeader
        back={isAdmin ? { href: `/exams/${term.id}`, label: term.name } : { href: '/marks', label: 'Marks' }}
        title={`${subjectName}, ${sectionLabel(sheet.className, sheet.sectionName)}`}
        note={submitted ? `${term.name}. These marks are submitted.` : term.name}
        actions={
          isAdmin && submitted && !published ? (
            <ActionDialog
              trigger="Return to the teacher"
              title="Return this mark sheet?"
              description="It becomes a draft again, and the teacher can change it."
              action={returnSheet}
              fixed={{ examSubjectId: examSubject.id, sectionId }}
              submit="Return sheet"
            />
          ) : null
        }
      />
      {students.length === 0 && <Alert variant="waiting" title="There are no students in this section" />}
      {!submitted && students.length > 0 && (
        <MarksForm
          examSubjectId={examSubject.id}
          sectionId={sectionId}
          theoryFull={examSubject.theoryFull}
          practicalFull={examSubject.practicalFull}
          students={students.map((student) => ({ ...student, theory: shown(student.theory), practical: shown(student.practical) }))}
        />
      )}
      {submitted && (
        <Card>
          <DataTable
            rows={students}
            rowKey={(student) => student.id}
            empty=""
            columns={[
              { head: 'Roll', cell: (student) => student.rollNumber, numeric: true },
              { head: 'Student', cell: (student) => student.name },
              { head: 'Theory', cell: (student) => shown(student.theory), numeric: true },
              ...(examSubject.practicalFull > 0 ? [{ head: 'Practical', cell: (student: Student) => shown(student.practical), numeric: true }] : []),
              ...(isAdmin ? [correction(sheet)] : []),
            ]}
          />
        </Card>
      )}
    </Page>
  );
}
