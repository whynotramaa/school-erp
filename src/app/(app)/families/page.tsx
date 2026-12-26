import type { Metadata } from 'next';
import { decideSuggestion } from '@/features/families/actions';
import { listSuggestions, type Suggestion } from '@/features/families/queries';
import { requirePage } from '@/shared/access/session';
import { formatBs } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { Facts } from '@/shared/layout/facts';
import { StudentsNav } from '@/shared/layout/sections-nav';
import { Card, CardBody, CardHeader } from '@/shared/ui/card';
import { Empty } from '@/shared/ui/empty';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Sibling matches' };

function Side({ heading, student }: { heading: string; student: Suggestion['student'] }) {
  return (
    <div className="min-w-0">
      <p className="px-inset pt-3 text-sm text-muted-foreground">{heading}</p>
      <Facts
        items={[
          { label: 'Name', value: `${student.name} (${student.code})` },
          { label: 'Father', value: student.fatherName },
          { label: 'Mother', value: student.motherName },
          { label: 'Phone', value: student.phone || 'None' },
          { label: 'Address', value: student.address || 'None' },
          { label: 'Born', value: student.birthDate ? formatBs(student.birthDate) : 'Missing' },
        ]}
      />
    </div>
  );
}

export default async function FamiliesPage() {
  const actor = await requirePage('families.manage');
  const suggestions = await listSuggestions(actor);
  return (
    <Page>
      <PageHeader title="Sibling matches" note="Both parents’ names match. Your decision is final, and the app does not ask about the same child again." />
      <StudentsNav />
      {suggestions.length === 0 && (
        <Card>
          <Empty title="Nothing to decide">A match appears here when a new child has the same parents’ names as another child.</Empty>
        </Card>
      )}
      <div className="grid gap-4">
        {suggestions.map(({ id, student, members }) => (
          <Card key={id}>
            <CardHeader title={`${student.name} and the family of ${members[0]?.fatherName ?? ''}`} />
            <div className="grid divide-y md:grid-cols-2 md:divide-x md:divide-y-0">
              <Side heading="New child" student={student} />
              <div className="divide-y">
                {members.map((member) => (
                  <Side key={member.id} heading="Already in the family" student={member} />
                ))}
              </div>
            </div>
            <CardBody className="flex flex-wrap gap-2 border-t">
              <ActionDialog
                trigger="Same family"
                variant="secondary"
                title="Join these children into one family?"
                description="They share one receipt and one parent account. With three or more active children, the youngest gets free tuition."
                action={decideSuggestion}
                fixed={{ suggestionId: id, decision: 'confirmed' }}
                submit="Confirm family"
              />
              <ActionDialog
                trigger="Not related"
                variant="ghost"
                title="Keep them apart?"
                description="You can still link them by hand later."
                action={decideSuggestion}
                fixed={{ suggestionId: id, decision: 'rejected' }}
                submit="Keep apart"
              />
            </CardBody>
          </Card>
        ))}
      </div>
    </Page>
  );
}
