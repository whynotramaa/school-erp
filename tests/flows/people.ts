import { expect, type Browser, type Page } from '@playwright/test';
import { addDays, today, weekdayOf } from '../../src/shared/calendar';

const names = { admin: 'admin@sample.invalid', accountant: 'accountant@sample.invalid', teacher: 'TCH-001', parent: 'parent@sample.invalid' };

export const openDay = weekdayOf(today()) === 6 ? addDays(today(), -1) : today();

export async function signIn(page: Page, role: keyof typeof names) {
  await page.goto('/sign-in');
  await page.getByLabel('Email or Teacher ID').fill(names[role]);
  await page.locator('input[name=password]').fill('sample-school-1');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Namaste' })).toBeVisible();
}

export async function pageFor(browser: Browser, role: keyof typeof names) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await signIn(page, role);
  return page;
}

export async function readyOffline(page: Page, path: string) {
  await page.waitForLoadState('networkidle');
  await page.goto(path);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
    }
  });
}
