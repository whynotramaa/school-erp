'use server';

import { action } from '@/shared/access/action';
import { categoryInput, expenseInput, voidExpenseInput } from './input';
import * as expenses from './service';

export const addCategory = action('expenses.record', categoryInput, (actor, input) => expenses.addCategory(actor, input.name));
export const recordExpense = action('expenses.record', expenseInput, expenses.recordExpense);
export const voidExpense = action('expenses.void', voidExpenseInput, (actor, input) =>
  expenses.voidExpense(actor, input.expenseId, input.reason),
);
