import type { Metadata } from 'next';
import { importOpeningBalances } from '@/features/fees/actions';
import { requirePage } from '@/shared/access/session';
import { FeesNav } from '@/shared/layout/sections-nav';
import { SheetImport } from '@/shared/spreadsheet/sheet-import';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Opening balances' };

export default async function OpeningPage() {
  await requirePage('fees.rates');
  return (
    <Page>
      <PageHeader
        title="Opening balances"
        note="What each student owed, or had paid ahead, before this system. Dues go on the next invoice. Each student can be loaded once, and if one row is wrong, none are saved."
      />
      <FeesNav rules />
      <SheetImport columns={['code', 'dues', 'advance']} templateName="kyambridge-opening-balances" save={importOpeningBalances} submit="Load the balances" />
    </Page>
  );
}
