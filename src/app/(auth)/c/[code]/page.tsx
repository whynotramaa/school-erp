import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { letterhead } from '@/features/school/queries';
import { scanStudentCard } from '@/features/students/cards';
import { getSignedIn } from '@/shared/access/session';
import { Facts } from '@/shared/layout/facts';
import { TextLink } from '@/shared/layout/text-link';
import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardHeader } from '@/shared/ui/card';

export const metadata: Metadata = { title: 'Student card', robots: { index: false } };

export default async function ScannedCardPage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, signedIn, school] = await Promise.all([params, getSignedIn(), letterhead()]);
  const actor = signedIn && !signedIn.mustChangePassword ? signedIn.actor : null;
  const scan = await scanStudentCard(actor, code);
  if (scan.kind === 'open') redirect(scan.path);
  if (scan.kind === 'class') {
    return (
      <>
        <Card>
          <CardHeader title={scan.name} note={scan.code} action={<Badge variant="done">Active</Badge>} />
          <Facts
            items={[
              { label: 'Class', value: scan.label },
              { label: 'Roll', value: scan.rollNumber },
            ]}
          />
        </Card>
        <TextLink href="/attendance/take">Take attendance</TextLink>
      </>
    );
  }
  return (
    <>
      {scan.kind === 'inactive' ? (
        <Alert variant="problem" title="This card is not active">
          It was replaced, or the student has left. Please hand it to the school office.
        </Alert>
      ) : (
        <Alert title="This is a student card of this school">Please return it to the school office. The child’s details stay private.</Alert>
      )}
      <Card>
        <Facts
          items={[
            { label: 'School', value: school.schoolName },
            { label: 'Address', value: school.address },
            ...(school.phone ? [{ label: 'Phone', value: school.phone }] : []),
          ]}
        />
      </Card>
      {school.phone && (
        <Button asChild size="lg">
          <a href={`tel:${school.phone.replace(/[^\d+]/g, '')}`}>Call the school</a>
        </Button>
      )}
      {!actor && (
        <p className="text-sm text-muted-foreground">
          School staff and parents can <TextLink href="/sign-in">sign in</TextLink>, then scan again.
        </p>
      )}
    </>
  );
}
