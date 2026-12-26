import type { Metadata } from 'next';
import Link from 'next/link';
import { bsYearOf, bsMonthOf, bsText, formatDate, today } from '@/shared/calendar';
import { listSections, yearOn } from '@/features/school/queries';
import { changeEnrollment, readmitStudent, recordLeaving, replaceCard, updateProfile } from '@/features/students/actions';
import { studentCard } from '@/features/students/cards';
import { placeFields, profileFields } from '@/features/students/fields';
import { getStudent } from '@/features/students/queries';
import { orNotFound, pageId, requirePage } from '@/shared/access/session';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { IdCard } from '@/shared/id-card/id-card';
import { PrintIdCards } from '@/shared/id-card/print-id-cards';
import { DataTable } from '@/shared/layout/data-table';
import { Facts } from '@/shared/layout/facts';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Student' };

const statusBadges = {
  active: <Badge variant="done">Active</Badge>,
  left: <Badge>Left</Badge>,
  graduated: <Badge variant="graduated">Graduated</Badge>,
};

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePage('students.manage');
  const student = await orNotFound(getStudent(actor, pageId((await params).id)));
  const year = await yearOn(today());
  const sections = year ? await listSections(year.id) : [];
  const current = student.enrollments.find((enrollment) => enrollment.yearId === year?.id);
  const card = await studentCard(actor, student.id);
  const fixed = { studentId: student.id };
  return (
    <Page>
      <PageHeader
        back={{ href: '/students', label: 'Students' }}
        title={student.name}
        note={`${student.code}${current ? `, ${current.label}, roll ${current.rollNumber}` : ''}`}
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href={`/families/${student.familyId}`}>Family</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href={`/fees/families/${student.familyId}`}>Fees</Link>
            </Button>
          </>
        }
      />
      <div className="grid items-start gap-4 lg:grid-cols-[306px_minmax(0,1fr)]">
        {card && (
          <div className="grid justify-items-center gap-3 lg:row-span-2">
            <IdCard card={card} />
            <div className="flex flex-wrap justify-center gap-2">
              <PrintIdCards cards={[card]} label="Print card" name={`id-card-${student.code}`} size="sm" />
              <ActionDialog
                trigger="Replace card"
                size="sm"
                title={`Replace the card of ${student.name}?`}
                description="Use this when a card is lost. The old card stops working now. Print the new one after this."
                action={replaceCard}
                fixed={fixed}
                submit="Replace card"
              />
            </div>
          </div>
        )}
        <Card className={card ? '' : 'lg:col-span-2'}>
          <CardHeader
            title="Profile"
            action={
              <ActionDialog
                trigger="Edit"
                size="sm"
                title="Edit profile"
                action={updateProfile}
                fields={profileFields(student)}
                fixed={fixed}
                submit="Save profile"
              />
            }
          />
          <Facts
            items={[
              { label: 'Status', value: statusBadges[student.status] },
              { label: 'Date of birth', value: student.birthDate ? formatDate(student.birthDate) : <Badge variant="missing">Missing</Badge> },
              { label: 'Father', value: student.fatherName },
              { label: 'Mother', value: student.motherName },
              { label: 'Phone', value: student.phone || 'None' },
              { label: 'Address', value: student.address || 'None' },
              { label: 'Admitted', value: formatDate(student.admittedOn) },
              { label: 'Parent emails', value: student.guardians.map((guardian) => guardian.email).join(', ') || 'None' },
            ]}
          />
        </Card>
        <Card className={card ? '' : 'lg:col-span-2'}>
          <CardHeader
            title="Classes"
            action={
              <div className="flex flex-wrap gap-2">
                {current && !current.endedOn && (
                  <>
                    <ActionDialog
                      trigger="Change"
                      size="sm"
                      title={`Change place in ${bsYearOf(bsMonthOf(today()))}`}
                      description="Past attendance and marks stay as they are."
                      action={changeEnrollment}
                      fields={placeFields(sections, current)}
                      fixed={fixed}
                      submit="Save place"
                    />
                    <ActionDialog
                      trigger="Leaves school"
                      size="sm"
                      title={`${student.name} is leaving`}
                      description="Monthly fees stop after this month. Any dues stay on the account."
                      action={recordLeaving}
                      fields={[
                        { name: 'leftOn', label: 'Last day, B.S.', kind: 'date', value: bsText(today()), wide: true },
                        { name: 'reason', label: 'Reason', kind: 'longText' },
                      ]}
                      fixed={fixed}
                      submit="Record leaving"
                      destructive
                    />
                  </>
                )}
                {student.status === 'left' && current && (
                  <ActionDialog
                    trigger="Returns to school"
                    size="sm"
                    title={`${student.name} is back`}
                    description="The student returns to the same class and roll number."
                    action={readmitStudent}
                    fixed={fixed}
                    submit="Record return"
                  />
                )}
              </div>
            }
          />
          <DataTable
            rows={student.enrollments}
            rowKey={(enrollment) => enrollment.id}
            empty="Not enrolled in any year."
            columns={[
              { head: 'Year', cell: (enrollment) => enrollment.bsYear },
              { head: 'Class', cell: (enrollment) => enrollment.label },
              { head: 'Roll', cell: (enrollment) => enrollment.rollNumber, numeric: true },
              { head: 'Transport', cell: (enrollment) => (enrollment.usesTransport ? 'Yes' : 'No'), wide: true },
              { head: 'Until', cell: (enrollment) => (enrollment.endedOn ? bsText(enrollment.endedOn) : ''), wide: true },
            ]}
          />
        </Card>
      </div>
    </Page>
  );
}
