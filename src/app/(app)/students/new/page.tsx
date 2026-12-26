import type { Metadata } from 'next';
import { currentYear, listSections } from '@/features/school/queries';
import { admitStudent } from '@/features/students/actions';
import { placeFields, profileFields } from '@/features/students/fields';
import { requirePage } from '@/shared/access/session';
import { bsText, today } from '@/shared/calendar';
import { ActionForm } from '@/shared/forms/action-form';
import { Card, CardBody } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Admit a student' };

export default async function AdmitPage() {
  await requirePage('students.manage');
  const year = await currentYear();
  const sections = year ? await listSections(year.id) : [];
  return (
    <Page>
      <PageHeader back={{ href: '/students', label: 'Students' }} title="Admit a student" note="The student ID is given when you save. If both parents’ names match another child, you will see a sibling match to decide." />
      <Card>
        <CardBody>
          <ActionForm
            action={admitStudent}
            submit="Admit student"
            fields={[
              ...profileFields(),
              { name: 'fatherEmail', optional: true, label: 'Father’s email', kind: 'email' },
              { name: 'motherEmail', optional: true, label: 'Mother’s email', kind: 'email' },
              { name: 'admittedOn', label: 'Admission date, B.S.', kind: 'date', value: bsText(today()) },
              ...placeFields(sections),
              { name: 'chargeAdmission', label: 'Charge the admission fee', kind: 'checkbox', value: false },
            ]}
          />
        </CardBody>
      </Card>
    </Page>
  );
}
