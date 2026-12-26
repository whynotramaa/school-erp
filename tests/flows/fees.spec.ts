import { expect, test, type Page } from '@playwright/test';
import { readyOffline, signIn } from './people';

async function printed(page: Page, button: string) {
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: button }).click();
  const tab = await popup;
  await expect.poll(() => tab.url()).toContain('blob:');
  const bytes = await page.evaluate(async (url) => [...new Uint8Array(await (await fetch(url)).arrayBuffer())], tab.url());
  await tab.close();
  const file = Buffer.from(bytes).toString('latin1');
  return { box: /MediaBox \[([^\]]+)\]/.exec(file)?.[1]?.trim().split(/\s+/).map((part) => Math.round(Number(part))), pages: file.match(/\/Type \/Page\b/g)?.length };
}

test('a family payment taken offline posts once and prints on A5 and A6', async ({ page, context }) => {
  await signIn(page, 'accountant');
  await readyOffline(page, '/fees/collect');
  await expect(page.getByText('Dues as of')).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await page.getByLabel('Find a family').fill('Chandani');
  await page.getByRole('option', { name: /Ramesh Sharma/ }).tap();
  await expect(page.getByText('The family owes 3,700.')).toBeVisible();
  await page.getByLabel('Amount received, ₹').fill('3700');
  await page.getByRole('button', { name: 'Save payment' }).tap();
  await expect(page.getByText('The receipt number is given when this payment syncs.')).toBeVisible();

  await context.setOffline(false);
  await page.getByRole('button', { name: 'Sync now' }).click();
  await expect(page.getByText(/Receipt REC-\d{4}-\d{4} is ready/)).toBeVisible();
  await page.getByRole('button', { name: 'Sync now' }).click();
  await page.getByRole('link', { name: 'Print receipt' }).click();

  for (const child of ['Anita Sharma', 'Bikash Sharma', 'Chandani Sharma']) await expect(page.getByRole('heading', { name: child })).toBeVisible();
  await expect(page.getByText('Sibling waiver')).toHaveCount(1);
  await expect(page.getByRole('row', { name: 'Sibling waiver -900' })).toBeVisible();
  expect(await printed(page, 'Print A5')).toEqual({ box: [0, 0, 420, 595], pages: 1 });
  expect(await printed(page, 'Print A6')).toEqual({ box: [0, 0, 298, 420], pages: 1 });

  await page.getByRole('link', { name: 'Family account' }).click();
  await expect(page.getByText(/, dues ₹0$/)).toHaveCount(3);
  await expect(page.getByRole('link', { name: /^REC-/ })).toHaveCount(1);
});
