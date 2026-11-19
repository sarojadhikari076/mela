import type { Browser } from '@playwright/test';

import { DASHBOARD, expect, followLink, signIn, test, type Page } from './support';

/**
 * The function sheet (doc 22, P1h; decisions 680 and 826): what the kitchen, the decorators and
 * the floor work from. The seed's Shrestha wedding, ten days on in the Grand Hall's evening, is
 * agreed on Premium for 650 plates with two add-ons and notes, so its sheet is full. A manager
 * sees the family's number and what they still owe; door staff see the function and neither. What
 * each role gets from the API is proved in `apps/api/test/function-sheet.test.ts`.
 *
 * Sessions of their own, so switching to Utsav Party Palace never moves the shared admin session.
 */
test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 375, height: 812 } });

const PASSWORD = 'Admin@123';

async function atUtsav(page: Page, email: string) {
  await signIn(page, { email, password: PASSWORD });

  const response = await page.request.post(`${DASHBOARD}/v1/auth/organization/set-active`, {
    headers: { Origin: DASHBOARD },
    data: { organizationSlug: 'utsav-party-palace' },
  });

  expect(response.ok()).toBe(true);
}

/** The Shrestha wedding's booking, from the bookings list's search, as a manager finds it. */
async function openShrestha(page: Page) {
  await page.goto('/venue/bookings?q=Shrestha');
  await followLink(page, page.getByRole('link', { name: 'Shrestha family' }).first());
  await expect(page.getByRole('heading', { name: 'Shrestha family', level: 1 })).toBeVisible();
}

/** The sheet's address, found as a manager: door staff can't search bookings. */
async function shresthaSheet(browser: Browser): Promise<string> {
  const page = await (
    await browser.newContext({ storageState: { cookies: [], origins: [] } })
  ).newPage();

  await atUtsav(page, 'manager@mela.com');
  await openShrestha(page);

  return (await page.getByRole('link', { name: 'Function sheet' }).getAttribute('href')) ?? '';
}

test('a manager opens the sheet from the booking: the plates, the menu, the number and what is owed', async ({
  page,
}) => {
  await atUtsav(page, 'manager@mela.com');
  await openShrestha(page);
  await followLink(page, page.getByRole('link', { name: 'Function sheet' }));

  await expect(
    page.getByRole('heading', { name: 'Shrestha family · Wedding', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('650', { exact: true })).toBeVisible();
  await expect(page.getByText('Premium', { exact: true })).toBeVisible();
  await expect(page.getByText('Stage decoration × 1')).toBeVisible();
  await expect(page.getByText('Family’s number')).toBeVisible();
  await expect(page.getByText('Still to pay')).toBeVisible();

  // The kitchen's copy, through the dashboard's own API path.
  const pdf = await page.request.get(
    (await page.getByRole('link', { name: 'Print' }).getAttribute('href')) ?? '',
  );

  expect(pdf.headers()['content-type']).toBe('application/pdf');
});

test('door staff read the sheet, without the family’s number or the money', async ({
  page,
  browser,
}) => {
  const sheet = await shresthaSheet(browser);

  await atUtsav(page, 'door@mela.com');
  await page.goto(sheet);

  await expect(
    page.getByRole('heading', { name: 'Shrestha family · Wedding', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('Plates guaranteed')).toBeVisible();
  await expect(page.getByText('Family’s number')).toHaveCount(0);
  await expect(page.getByText('Still to pay')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Open the booking' })).toHaveCount(0);
});

test('the functions list runs a week at a time, or the month', async ({ page }) => {
  await atUtsav(page, 'manager@mela.com');
  await page.goto('/venue/functions');

  const period = page.getByRole('navigation', { name: 'Period' });

  await expect(period.getByRole('link', { name: 'This week' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await followLink(page, period.getByRole('link', { name: 'This month' }));
  await expect(page).toHaveURL(/range=month/);
  await expect(period.getByRole('link', { name: 'This month' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});
