import { expect, test } from '@playwright/test';
import { bsText } from '../../src/shared/calendar';
import { openDay, pageFor, readyOffline, signIn } from './people';

test('a class of 40 is taken offline in under a minute, sent once, and corrected by the Admin', async ({ page, context, browser }) => {
  await signIn(page, 'teacher');
  await readyOffline(page, '/attendance/take');
  await expect(page.getByRole('heading', { name: 'Take attendance' })).toBeVisible();
  await expect(page.getByLabel('Class', { exact: true })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  const started = Date.now();
  await page.getByLabel('Day', { exact: true }).selectOption(openDay);
  await expect(page.getByRole('button', { name: 'Submit', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Mark all present' }).tap();
  const rows = page.getByRole('button', { name: /, absent$/ });
  await expect(rows).toHaveCount(40);
  for (const roll of [3, 17, 38]) await rows.nth(roll - 1).tap();
  await page.getByRole('button', { name: 'Submit', exact: true }).tap();
  await expect(page.getByRole('dialog')).toContainText('37 present, 3 absent');
  await page.getByRole('button', { name: 'Submit attendance' }).tap();
  await expect(page.getByText('It is sent as soon as there is internet.')).toBeVisible();
  expect(Date.now() - started).toBeLessThan(60_000);

  await page.reload();
  await page.getByLabel('Day', { exact: true }).selectOption(openDay);
  await expect(page.getByText('It is sent as soon as there is internet.')).toBeVisible();

  await context.setOffline(false);
  await page.getByRole('button', { name: 'Sync now' }).click();
  await expect(page.getByText('Submitted and locked.')).toBeVisible();

  const admin = await pageFor(browser, 'admin');
  await admin.goto(`/attendance?date=${bsText(openDay)}`);
  await expect(admin.getByRole('row', { name: /Class 1 A 3 Submitted/ })).toHaveCount(1);
  await admin.getByRole('link', { name: 'Class 1 A' }).click();
  await expect(admin.getByRole('button', { name: /^Mark .* present$/ })).toHaveCount(3);
  await admin.getByRole('button', { name: /^Mark .* present$/ }).first().click();
  await admin.getByLabel('Reason').fill('Came late, the teacher missed it');
  await admin.getByRole('dialog').getByRole('button', { name: 'Mark present' }).click();
  await expect(admin.getByRole('dialog')).toBeHidden();
  await expect(admin.getByRole('button', { name: /^Mark .* present$/ })).toHaveCount(2);
});
