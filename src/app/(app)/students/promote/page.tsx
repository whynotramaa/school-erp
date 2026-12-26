import type { Metadata } from 'next';
import { listSections, listYears } from '@/features/school/queries';
import { PromoteForm } from '@/features/students/components/promote-form';
import { sectionOptions } from '@/features/students/fields';
import { studentsToPromote } from '@/features/students/queries';
import { requirePage } from '@/shared/access/session';
import { idInput } from '@/shared/input';
import { Filters } from '@/shared/layout/filters';
import { readQuery, type SearchParams } from '@/shared/layout/query';
import { StudentsNav } from '@/shared/layout/sections-nav';
import { TextLink } from '@/shared/layout/text-link';
import { Alert } from '@/shared/ui/alert';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Move up a year' };

export default async function PromotePage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePage('students.manage');
  const query = await readQuery(searchParams);
  const sectionId = idInput.safeParse(query('section')).data ?? '';
  const [next, from] = await listYears();
  const [fromSections, toSections, students] = await Promise.all([
    from ? listSections(from.id) : [],
    next ? listSections(next.id) : [],
    sectionId ? studentsToPromote(actor, sectionId) : [],
  ]);
  const ready = from && next && next.bsYear === from.bsYear + 1;
  return (
    <Page>
      <PageHeader title="Move up a year" note="Past attendance, marks and fees stay with the student." />
      <StudentsNav />
      {ready ? (
        <>
          <Filters
            path="/students/promote"
            fields={[
              {
                name: 'section',
                label: `Class in ${from.bsYear}`,
                kind: 'select',
                blank: 'Choose a class',
                options: sectionOptions(fromSections),
                value: sectionId,
              },
            ]}
          />
          {students.length > 0 && (
            <PromoteForm key={sectionId} fromSectionId={sectionId} students={students} targets={sectionOptions(toSections).map((option) => ({ ...option, label: `${option.label}, ${next.bsYear}` }))} />
          )}
          {sectionId && students.length === 0 && <Alert title="Everyone in this class has been moved." />}
        </>
      ) : (
        <Alert variant="waiting" title="Add the next school year first">
          <TextLink href="/settings/classes">Open Settings</TextLink>, add the next year and its sections, then come back.
        </Alert>
      )}
    </Page>
  );
}
