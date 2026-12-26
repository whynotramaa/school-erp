import type { Metadata } from 'next';
import Link from 'next/link';
import { currentYear, listSections } from '@/features/school/queries';
import { ExportStudents } from '@/features/students/components/export-students';
import { sectionOptions } from '@/features/students/fields';
import { listStudents } from '@/features/students/queries';
import { studentStatuses } from '@/features/students/input';
import { requirePage } from '@/shared/access/session';
import { idInput } from '@/shared/input';
import { DataTable } from '@/shared/layout/data-table';
import { Filters } from '@/shared/layout/filters';
import { Pager } from '@/shared/layout/pager';
import { pageNumber, readQuery, type SearchParams } from '@/shared/layout/query';
import { StudentsNav } from '@/shared/layout/sections-nav';
import { TextLink } from '@/shared/layout/text-link';
import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Students' };

export default async function StudentsPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePage('students.manage');
  const query = await readQuery(searchParams);
  const year = await currentYear();
  if (!year) {
    return (
      <Page>
        <PageHeader title="Students" />
        <Alert variant="waiting" title="Add this school year first">
          <TextLink href="/settings/classes">Open Settings</TextLink> and add the current year, its classes and sections.
        </Alert>
      </Page>
    );
  }
  const search = query('search');
  const status = studentStatuses.find((value) => value === query('status')) ?? 'active';
  const sectionId = idInput.safeParse(query('section')).data ?? '';
  const sort = query('sort');
  const page = pageNumber(query('page'));
  const [sections, { rows, total, pages }] = await Promise.all([
    listSections(year.id),
    listStudents(actor, year.id, { search, sectionId: sectionId || null, status, sort, page }),
  ]);
  return (
    <Page>
      <PageHeader
        title="Students"
        note={`${total} shown, school year ${year.bsYear}`}
        actions={
          <>
            <ExportStudents />
            <Button asChild variant="accent">
              <Link href="/students/new">Admit a student</Link>
            </Button>
          </>
        }
      />
      <StudentsNav />
      <Filters
        path="/students"
        fields={[
          { name: 'search', label: 'Name, ID, phone or father', value: search },
          { name: 'section', label: 'Class', kind: 'select', blank: 'All classes', options: sectionOptions(sections), value: sectionId },
          {
            name: 'status',
            label: 'Status',
            kind: 'select',
            value: status,
            options: [
              { value: 'active', label: 'Active' },
              { value: 'left', label: 'Left' },
              { value: 'graduated', label: 'Graduated' },
            ],
          },
        ]}
      />
      <Card>
        <DataTable
          rows={rows}
          rowKey={(student) => student.id}
          empty="No students match."
          sort={{ path: '/students', query: { search, status, section: sectionId }, value: sort }}
          columns={[
            { head: 'Student', sort: 'name', cell: (student) => <TextLink href={`/students/${student.id}`}>{student.name}</TextLink> },
            { head: 'Class', cell: (student) => (student.className ? `${student.className} ${student.sectionName}` : 'Not enrolled') },
            { head: 'Roll', sort: 'roll', cell: (student) => student.rollNumber, numeric: true },
            { head: 'ID', sort: 'code', cell: (student) => student.code, wide: true },
            { head: 'Father', cell: (student) => student.fatherName, wide: true },
            { head: 'Phone', cell: (student) => student.phone ?? 'None', wide: true },
          ]}
        />
      </Card>
      <Pager path="/students" query={{ search, status, section: sectionId, sort }} page={page} pages={pages} hasMore={page < pages} />
    </Page>
  );
}
