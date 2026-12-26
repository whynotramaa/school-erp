import type { Metadata } from 'next';
import Link from 'next/link';
import { copySubjects, publishResults, removeExamSubject, setExamSubject } from '@/features/exams/actions';
import { SheetStatus } from '@/features/exams/components/sheet-status';
import { getTerm, listSubjects, termsWithSubjects } from '@/features/exams/queries';
import { orNotFound, pageId, requirePage } from '@/shared/access/session';
import { formatDate, toBs } from '@/shared/calendar';
import { TaskSteps } from '@/shared/charts/task-steps';
import { ActionDialog } from '@/shared/forms/action-dialog';
import type { FieldSpec } from '@/shared/forms/fields';
import { DataTable } from '@/shared/layout/data-table';
import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Exam term' };

type Term = Awaited<ReturnType<typeof getTerm>>;
type Paper = Term['classes'][number]['papers'][number];

const markFields = (paper?: Paper): FieldSpec[] => [
  { name: 'theoryFull', label: 'Theory, full marks', kind: 'number', value: paper?.theoryFull ?? 100 },
  { name: 'theoryPass', label: 'Theory, pass marks', kind: 'number', value: paper?.theoryPass ?? 35 },
  { name: 'practicalFull', label: 'Practical, full marks', kind: 'number', value: paper?.practicalFull ?? 0, hint: '0 if there is no practical' },
  { name: 'practicalPass', label: 'Practical, pass marks', kind: 'number', value: paper?.practicalPass ?? 0 },
];

type ClassRow = Term['classes'][number];

function AddSubject({ termId, row, subjects }: { termId: string; row: ClassRow; subjects: Awaited<ReturnType<typeof listSubjects>> }) {
  return (
    <ActionDialog
      trigger="Add a subject"
      size="sm"
      title={`Add a subject to ${row.name}`}
      action={setExamSubject}
      fixed={{ termId, classId: row.id }}
      fields={[
        {
          name: 'subjectId',
          label: 'Subject',
          kind: 'select',
          blank: 'Choose a subject',
          wide: true,
          options: subjects
            .filter((subject) => !row.papers.some((paper) => paper.subjectId === subject.id))
            .map((subject) => ({ value: subject.id, label: subject.name })),
        },
        ...markFields(),
      ]}
      submit="Add subject"
    />
  );
}

const sheetsOf = (row: ClassRow) => row.papers.flatMap((paper) => paper.sheets);
const waitingIn = (row: ClassRow) => sheetsOf(row).filter((sheet) => sheet.status !== 'submitted').length;
const isReady = (row: ClassRow) => sheetsOf(row).length > 0 && waitingIn(row) === 0 && !row.published;

function ClassHead({ term, row, subjects }: { term: Term; row: ClassRow; subjects: Awaited<ReturnType<typeof listSubjects>> }) {
  const total = sheetsOf(row).length;
  const submitted = total - waitingIn(row);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="font-medium">{row.name}</p>
        <p className="text-sm text-muted-foreground">
          {submitted} of {total} mark sheets submitted{row.published ? ', published' : ''}
        </p>
        <TaskSteps done={submitted} total={total} />
      </div>
      <div className="flex flex-wrap gap-2">
        <AddSubject termId={term.id} row={row} subjects={subjects} />
        {row.published && (
          <Button asChild size="sm" variant="secondary">
            <Link href={`/exams/${term.id}/${row.id}`}>Report cards</Link>
          </Button>
        )}
        {total > 0 && submitted === total && (
          <ActionDialog
            trigger={row.published ? 'Publish again' : 'Publish'}
            size="sm"
            variant={row.published ? 'secondary' : 'default'}
            title={`Publish ${term.name} for ${row.name}?`}
            description="Parents see their own child’s report card at once. Marks lock for the teacher."
            action={publishResults}
            fixed={{ termId: term.id, classId: row.id }}
            submit="Publish results"
          />
        )}
      </div>
    </div>
  );
}

export default async function TermPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePage('results.publish');
  const id = pageId((await params).id);
  const [term, subjects, otherTerms] = await Promise.all([orNotFound(getTerm(actor, id)), listSubjects(), termsWithSubjects(actor, id)]);
  const started = term.classes.filter((row) => row.papers.length > 0).toSorted((first, second) => Number(isReady(second)) - Number(isReady(first)));
  const papers = started.flatMap((row) => row.papers.map((paper) => ({ row, paper })));
  const ready = started.filter(isReady).length;
  const published = started.filter((row) => row.published).length;
  const empty = term.classes.filter((row) => row.papers.length === 0);
  const copySources = [
    ...otherTerms.map((other) => ({ value: `term:${other.id}`, label: `${other.name}, ${toBs(other.startsOn).year}` })),
    ...started.map((row) => ({ value: `class:${row.id}`, label: `${row.name}, this term` })),
  ];
  return (
    <Page>
      <PageHeader back={{ href: '/exams', label: 'Exams' }} title={term.name} note={`${formatDate(term.startsOn)} to ${formatDate(term.endsOn)}. ${ready} of ${term.classes.length} classes ready to publish, ${published} published.`} />
      <div className="grid gap-4">
        {term.classes.length === 0 && <Alert variant="waiting" title="There are no classes in this year">Add sections in Settings first.</Alert>}
        {started.length > 0 && (
          <Card>
            <DataTable
              rows={papers}
              rowKey={({ paper }) => paper.id}
              empty=""
              groupOf={({ row }) => row.id}
              groupHead={({ row }) => <ClassHead term={term} row={row} subjects={subjects} />}
              columns={[
                { head: 'Subject', cell: ({ paper }) => paper.subjectName },
                { head: 'Theory', cell: ({ paper }) => `${paper.theoryFull}, pass ${paper.theoryPass}`, wide: true },
                { head: 'Practical', cell: ({ paper }) => (paper.practicalFull > 0 ? `${paper.practicalFull}, pass ${paper.practicalPass}` : 'None'), wide: true },
                {
                  head: 'Mark sheets',
                  cell: ({ paper }) => (
                    <ul className="grid gap-2">
                      {paper.sheets.map((sheet) => (
                        <li key={sheet.sectionId} className="flex flex-wrap items-center gap-2">
                          <Link href={`/marks/${paper.id}/${sheet.sectionId}`} className="underline decoration-border underline-offset-4 hover:decoration-current">
                            {sheet.label}
                          </Link>
                          <SheetStatus status={sheet.status} />
                        </li>
                      ))}
                    </ul>
                  ),
                },
                {
                  head: 'Change',
                  actions: true,
                  cell: ({ row, paper }) =>
                    paper.sheets.every((sheet) => sheet.status === 'not started') && (
                      <div className="flex flex-wrap justify-end gap-2">
                        <ActionDialog
                          trigger="Edit"
                          size="sm"
                          title={`${paper.subjectName}, ${row.name}`}
                          action={setExamSubject}
                          fixed={{ termId: term.id, classId: row.id, subjectId: paper.subjectId }}
                          fields={markFields(paper)}
                          submit="Save marks"
                        />
                        <ActionDialog
                          trigger="Remove"
                          size="sm"
                          title={`Remove ${paper.subjectName} from ${row.name}?`}
                          action={removeExamSubject}
                          fixed={{ examSubjectId: paper.id }}
                          submit="Remove subject"
                          destructive
                        />
                      </div>
                    ),
                },
              ]}
            />
          </Card>
        )}
        {empty.length > 0 && (
          <Card>
            <CardHeader title="Classes without subjects" note="Add subjects to start the mark sheets."
              action={
                copySources.length > 0 && (
                  <ActionDialog
                    trigger="Copy subjects"
                    title="Copy subjects and full marks"
                    description="From another term, each class gets the subjects it had then."
                    action={copySubjects}
                    fixed={{ termId: term.id }}
                    fields={[
                      { name: 'source', label: 'Copy from', kind: 'select', blank: 'Choose a term or class', options: copySources, wide: true },
                      {
                        name: 'classId',
                        label: 'Copy to',
                        kind: 'select',
                        blank: `All ${empty.length} classes without subjects`,
                        options: empty.map((row) => ({ value: row.id, label: row.name })),
                        wide: true,
                      },
                    ]}
                    submit="Copy subjects"
                  />
                )
              }
            />
            <DataTable
              rows={empty}
              rowKey={(row) => row.id}
              empty=""
              columns={[
                { head: 'Class', cell: (row) => row.name },
                { head: 'Subjects', cell: (row) => <AddSubject termId={term.id} row={row} subjects={subjects} />, numeric: true },
              ]}
            />
          </Card>
        )}
      </div>
    </Page>
  );
}
