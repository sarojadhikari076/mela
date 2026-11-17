import { addDays, dateInNepal } from '@mela/i18n';

import { DASHBOARD, expect, signIn, test, type Page } from './support';

/**
 * The function sheet (doc 22, P1h; decision 680): what the kitchen, the decorators and the floor
 * work from. The seed's Shrestha wedding, ten days on in the Grand Hall's evening, is agreed on
 * Premium for 650 plates with two add-ons and notes, so its sheet is full. A manager sees the
 * family's number and what they still owe; door staff see the function and neither. What each role
 * gets from the API is proved in `apps/api/test/function-sheet.test.ts`.
 *
 * Sessions of their own, so switching to Utsav Party Palace never moves the shared admin session.
 */
test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 375, height: 812 } });

const PASSWORD = 'Admin@123';

/** The Shrestha wedding's day, as `seed/palace-bookings.ts` books it: ten days on in Nepal. */
const shresthaDate = () => addDays(dateInNepal(new Date()), 10);

async function atUtsav(page: Page, email: string) {
  await signIn(page, { email, password: PASSWORD });

  const response = await page.request.post(`${DASHBOARD}/v1/auth/organization/set-active`, {
    headers: { Origin: DASHBOARD },
    data: { organizationSlug: 'utsav-party-palace' },
  });

  expect(response.ok()).toBe(true);
}

test('a manager opens the sheet from the booking: the menu, the number and what is owed', async ({
  page,
}) => {
  await atUtsav(page, 'manager@mela.com');
  await page.goto(`/venue/functions?date=${shresthaDate()}`);
  await page
    .locator('div', {
      hasText: 'Shrestha family · Wedding',
      has: page.getByRole('link', { name: 'Open the booking' }),
    })
    .last()
    .getByRole('link', { name: 'Open the booking' })
    .click();
  await page.getByRole('link', { name: 'Function sheet' }).click();

  await expect(page.getByRole('heading', { name: 'Function sheet', level: 1 })).toBeVisible();
  await expect(page.getByText('Shrestha family · Wedding')).toBeVisible();
  await expect(page.getByText('650', { exact: true })).toBeVisible();
  await expect(page.getByText('Premium', { exact: true })).toBeVisible();
  await expect(page.getByText('Stage decoration × 1')).toBeVisible();
  await expect(page.getByText('Family’s number')).toBeVisible();
  await expect(page.getByText('Still to pay')).toBeVisible();

  // The kitchen's copy, through the dashboard's own API path.
  const pdf = await page.request.get(
    (await page.getByRole('link', { name: 'Print for the kitchen' }).getAttribute('href')) ?? '',
  );

  expect(pdf.headers()['content-type']).toBe('application/pdf');
});

test('door staff read the day’s sheets, without the family’s number or the money', async ({
  page,
}) => {
  await atUtsav(page, 'door@mela.com');
  await page.goto(`/venue/functions?date=${shresthaDate()}`);

  await expect(page.getByText('Shrestha family · Wedding')).toBeVisible();
  await expect(page.getByText('Plates guaranteed').first()).toBeVisible();
  await expect(page.getByText('Family’s number')).toHaveCount(0);
  await expect(page.getByText('Still to pay')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Open the booking' })).toHaveCount(0);
});
