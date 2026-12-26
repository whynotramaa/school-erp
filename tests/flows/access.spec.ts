import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { openDay, pageFor, signIn } from './people';

const idIn = (href: string | null) => href?.split('/').at(-1) ?? '';

test('people only reach their own records, by address or by request', async ({ page, browser }) => {
  const admin = await pageFor(browser, 'admin');
  await admin.goto('/students?search=Deepa');
  const stranger = idIn(await admin.getByRole('link', { name: 'Deepa Karn' }).getAttribute('href'));
  await admin.goto('/fees/receipts');
  const receipt = idIn(await admin.getByRole('link', { name: /^REC-/ }).last().getAttribute('href'));

  await signIn(page, 'parent');
  for (const path of ['/students', `/students/${stranger}`, '/fees', `/fees/receipts/${receipt}`, '/settings', '/payroll', '/attendance', '/marks', '/audit']) {
    await page.goto(path);
    await expect(page, path).toHaveURL('/');
  }
  for (const path of [`/children/${stranger}`, `/family/receipts/${receipt}`]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Namaste' })).toBeHidden();
    await expect(page.getByText('Deepa')).toHaveCount(0);
    await expect(page.getByText('REC-')).toHaveCount(0);
  }
  for (const path of ['/api/offline/families', '/api/offline/classes']) expect((await page.request.get(path)).ok(), path).toBe(false);
  const forged = { v: 1, id: randomUUID(), userId: 'someone', recordedAt: new Date().toISOString(), kind: 'attendance', payload: { sectionId: randomUUID(), date: openDay, marks: [] } };
  expect((await page.request.post('/api/sync', { data: forged })).ok()).toBe(false);

  const signedOut = await (await browser.newContext()).newPage();
  await signedOut.goto(`/students/${stranger}`);
  await expect(signedOut).toHaveURL(/\/sign-in/);
});

test('a parent sees every child, their dues and report cards', async ({ page }) => {
  await signIn(page, 'parent');
  for (const child of ['Anita Sharma', 'Bikash Sharma', 'Chandani Sharma']) await expect(page.getByRole('heading', { name: child })).toBeVisible();
  await page.goto('/family/results');
  await expect(page.getByRole('heading', { name: 'Chandani Sharma, First term' })).toBeVisible();
});

test('the Admin admits a sibling and confirms the match', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto('/families');
  await expect(page.getByText('Mohan Karn', { exact: true })).toHaveCount(2);
  await page.getByRole('button', { name: 'Same family' }).click();
  await page.getByRole('button', { name: 'Confirm family' }).click();
  await expect(page.getByText('Nothing to decide')).toBeVisible();
});
