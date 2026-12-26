'use server';

import { action } from '@/shared/access/action';
import { advanceInput, itemInput, payInput, runIdInput, runInput } from './input';
import * as payroll from './service';

export const createRun = action('payroll.manage', runInput, async (actor, input) => ({
  goTo: `/payroll/${await payroll.createRun(actor, input.month)}`,
}));

export const refreshRun = action('payroll.manage', runIdInput, (actor, input) => payroll.refreshRun(actor, input.runId));
export const setItem = action('payroll.manage', itemInput, payroll.setItem);
export const approveRun = action('payroll.manage', runIdInput, (actor, input) => payroll.approveRun(actor, input.runId));
export const markPaid = action('payroll.manage', payInput, (actor, input) => payroll.markPaid(actor, input.runId, input.paidOn));
export const giveAdvance = action('payroll.manage', advanceInput, payroll.giveAdvance);
