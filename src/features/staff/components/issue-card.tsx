'use client';

import { issueCard } from '@/features/staff/actions';
import { callAction } from '@/shared/forms/use-action';
import { usePrint } from '@/shared/print/use-print';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/shared/ui/dialog';

export function IssueCard({ staffId, code, schoolName, hasCard }: { staffId: string; code: string; schoolName: string; hasCard: boolean }) {
  const { busy, print } = usePrint();
  const make = async () => {
    const [{ IdCardsPdf }, { staffTheme }, issued] = await Promise.all([
      import('@/shared/id-card/id-card-pdf'),
      import('@/shared/id-card/art'),
      callAction(() => issueCard({ staffId })),
    ]);
    if (!issued.ok) throw new Error('card refused');
    const { token, name, position } = issued.data;
    const card = {
      key: code,
      schoolName,
      year: 'Staff',
      name,
      facts: [
        { label: 'Position', value: position },
        { label: 'ID', value: code },
      ],
      note: 'Found? Return it to the school.',
      qr: token,
      theme: staffTheme,
    };
    return <IdCardsPdf cards={[card]} />;
  };
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="secondary">{hasCard ? 'Replace card' : 'Make a card'}</Button>
      </DialogTrigger>
      <DialogContent
        title={hasCard ? 'Replace this card?' : 'Make a QR card?'}
        description={
          hasCard
            ? 'The old card stops working now. The new card opens as a page to print.'
            : 'The card opens as a page to print. Print it now, because the same card cannot be opened again.'
        }
      >
        <DialogClose asChild>
          <Button disabled={busy} onClick={() => void print(`card-${code}`, make)}>
            {hasCard ? 'Replace and print' : 'Make and print'}
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
