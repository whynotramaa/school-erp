'use server';

import { z } from 'zod';
import { action } from '@/shared/access/action';
import { formatMoney } from '@/shared/money';
import {
  chargeInput,
  feeHeadInput,
  invoiceRunInput,
  openingRowsInput,
  rateInput,
  receiptInput,
  reverseLineInput,
  reversePaymentInput,
} from './input';
import * as fees from './service';

export const addFeeHead = action('fees.rates', feeHeadInput, (actor, input) => fees.addFeeHead(actor, input.name));
export const setRate = action('fees.rates', rateInput, fees.setRate);
export const approveFeeTable = action('fees.rates', z.object({}), (actor) => fees.approveFeeTable(actor));

export const addCharges = action('fees.charge', chargeInput, async (actor, input) => {
  const { added } = await fees.addCharges(actor, input);
  return { notice: added === 1 ? 'Charge added. It goes on the next invoice.' : `${added} charges added. They go on the next invoices.` };
});

export const runInvoices = action('fees.invoice', invoiceRunInput, async (actor, input) => {
  const { issued, failed, held } = await fees.runInvoices(actor, input.month);
  const notes = [
    `${issued} invoices issued.`,
    held > 0 ? `${held} held.` : '',
    failed > 0 ? `${failed} families could not be billed. Run the month again.` : '',
  ];
  return { notice: notes.filter(Boolean).join(' ') };
});

export const reversePayment = action('fees.reverse', reversePaymentInput, (actor, input) =>
  fees.reversePayment(actor, input.paymentId, input.reason),
);

export const reverseCharge = action('fees.reverse', reverseLineInput, (actor, input) =>
  fees.reverseCharge(actor, input.lineId, input.reason),
);

export const markPrinted = action('fees.collect', receiptInput, (actor, input) => fees.markPrinted(actor, input.receiptId));

export const importOpeningBalances = action('fees.rates', openingRowsInput, async (actor, input) => {
  const { rows, dues, advances } = await fees.importOpeningBalances(actor, input);
  return { notice: `${rows} rows imported. Dues ${formatMoney(dues)}, advances ${formatMoney(advances)}.` };
});
