import type { Metadata } from 'next';
import { attendanceInput } from '@/features/attendance/input';
import { paymentModeNames } from '@/features/fees/receipt';
import { paymentInput } from '@/features/fees/input';
import { settleReview } from '@/features/sync/actions';
import { listReviews } from '@/features/sync/service';
import { requirePage } from '@/shared/access/session';
import { formatDate, formatInstant } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import type { FieldSpec } from '@/shared/forms/fields';
import { Facts, type Fact } from '@/shared/layout/facts';
import { formatMoney } from '@/shared/money';
import { Card, CardBody, CardHeader } from '@/shared/ui/card';
import { Empty } from '@/shared/ui/empty';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Entries to review' };

type Review = Awaited<ReturnType<typeof listReviews>>[number];

const reason: FieldSpec = { name: 'reason', label: 'Reason', kind: 'longText' };

function factsOf({ kind, payload, names }: Review): Fact[] {
  const nameOf = (id: string) => names.get(id) ?? 'Unknown student';
  if (kind === 'attendance') {
    const input = attendanceInput.safeParse(payload);
    if (!input.success) return [];
    const absent = input.data.marks.filter((mark) => mark.status === 'absent').map((mark) => nameOf(mark.studentId));
    return [
      { label: 'Day', value: formatDate(input.data.date) },
      { label: 'Marked absent here', value: absent.join(', ') || 'Nobody' },
    ];
  }
  const input = paymentInput.safeParse(payload);
  if (!input.success) return [];
  return [
    { label: 'Amount', value: formatMoney(input.data.amount) },
    { label: 'Paid by', value: [paymentModeNames[input.data.mode], input.data.reference].filter(Boolean).join(', ') },
    { label: 'Children', value: input.data.studentIds.map(nameOf).join(', ') },
  ];
}

function childOptions({ payload, names }: Review) {
  const input = paymentInput.safeParse(payload);
  return input.success ? input.data.studentIds.map((id) => ({ value: id, label: names.get(id) ?? 'Unknown student' })) : [];
}

function Decision({ review }: { review: Review }) {
  if (review.kind === 'attendance') {
    return (
      <>
        <ActionDialog
          trigger="Keep the first one"
          variant="default"
          title="Keep the attendance that arrived first?"
          description="This second submission is closed. Nothing changes."
          action={settleReview}
          fixed={{ operationId: review.id, decision: 'dismiss' }}
          fields={[reason]}
          submit="Keep the first one"
        />
        <ActionDialog
          trigger="Use this one"
          title="Correct the attendance to match this one?"
          description="Each difference is recorded as a correction, with your reason. Emails follow the usual correction rules."
          action={settleReview}
          fixed={{ operationId: review.id, decision: 'apply' }}
          fields={[reason]}
          submit="Use this one"
        />
      </>
    );
  }
  return (
    <>
      <ActionDialog
        trigger="Post the payment"
        variant="default"
        title="Which family does this money belong to?"
        description="Choose a child. The payment goes to that child’s family, oldest dues first."
        action={settleReview}
        fixed={{ operationId: review.id, decision: 'apply' }}
        fields={[{ name: 'studentId', label: 'Child', kind: 'select', blank: 'Choose a child', options: childOptions(review), wide: true }, reason]}
        submit="Post payment"
      />
      <ActionDialog
        trigger="Do not post"
        title="Close this payment without posting it?"
        description="Only do this if the money was returned, or was posted another way."
        action={settleReview}
        fixed={{ operationId: review.id, decision: 'dismiss' }}
        fields={[reason]}
        submit="Close without posting"
        destructive
      />
    </>
  );
}

export default async function ReviewsPage() {
  const actor = await requirePage('sync.review');
  const reviews = await listReviews(actor);
  return (
    <Page>
      <PageHeader back={{ href: '/', label: 'Home' }} title="Entries to review" note="These were saved on a device, but could not be added by themselves." />
      <div className="grid gap-4">
        {reviews.length === 0 && (
          <Card>
            <Empty title="Nothing to review">Entries appear here when two people submit the same class, or a payment no longer fits a family.</Empty>
          </Card>
        )}
        {reviews.map((review) => (
          <Card key={review.id} className="max-w-[640px]">
            <CardHeader title={review.message} note={`Saved ${formatInstant(review.recordedAt)}`} />
            <Facts items={factsOf(review)} />
            <CardBody className="flex flex-wrap gap-2 border-t">
              <Decision review={review} />
            </CardBody>
          </Card>
        ))}
      </div>
    </Page>
  );
}
