import { addDays, bikramSambatMonth, bikramSambatOfDate, dateInNepal } from '@mela/i18n';
import type { Locator } from '@playwright/test';

import { DASHBOARD, expect, FINANCE, signIn, test, type Page } from './support';

/**
 * A palace's calendar and bookings (doc 22, P1d; the calendar as decision 820 draws it). The demo
 * the December visits rest on: a manager answers whether a date is free from the month, opens the
 * day, holds a hall for the family on the phone from the day's sheet, and the hold can be released
 * from the booking. The database's refusal of a double booking is proved in
 * `apps/api/test/bookings.test.ts`; here, that the screens say what it holds.
 *
 * Sessions of their own, so switching to Utsav Party Palace never moves the shared admin session.
 */
test.use({ storageState: { cookies: [], origins: [] } });

const MANAGER = { email: 'manager@mela.com', password: 'Admin@123' };

/** Signs in and makes Utsav Party Palace, seeded with its halls and a Mangsir of bookings, active. */
async function atUtsav(page: Page, account: typeof MANAGER) {
  await signIn(page, account);

  const response = await page.request.post(`${DASHBOARD}/v1/auth/organization/set-active`, {
    headers: { Origin: DASHBOARD },
    data: { organizationSlug: 'utsav-party-palace' },
  });

  expect(response.ok()).toBe(true);
}

/**
 * The Shrestha wedding's day: the seed books the Grand Hall evening ten days after it runs
 * (`seed/palace-bookings.ts`), so the day is worked out the same way, as the address names it.
 */
function shresthaDay() {
  const date = addDays(dateInNepal(new Date()), 10);
  const day = bikramSambatOfDate(date);

  if (!day) {
    throw new Error('Today is outside the Bikram Sambat table');
  }

  return {
    calendar: `/venue/calendar?year=${String(day.year)}&month=${String(day.month)}`,
    label: `${String(day.day)} ${bikramSambatMonth(day.month)} ${String(day.year)}`,
  };
}

/**
 * Opens a day's sheet from its cell in the month, pressing again until it shows: the grid is the
 * route's own client component, so a press before it hydrates is lost.
 */
async function openDay(page: Page, label: string): Promise<Locator> {
  const sheet = page.getByRole('dialog', { name: new RegExp(`^${label} · `) });

  await expect(async () => {
    await page
      .getByRole('grid')
      .getByRole('button', { name: new RegExp(`^${label} · `) })
      .click({ timeout: 2_000 });
    await expect(sheet).toBeInViewport({ ratio: 1, timeout: 1_000 });
  }).toPass();

  return sheet;
}

/** A hall's shift in a day's sheet: the row says its state, and whose it is. */
const slotRow = (sheet: Locator, hall: string, shift: string) =>
  sheet
    .getByRole('region', { name: hall })
    .getByRole('listitem')
    .filter({ has: sheet.page().getByText(shift, { exact: true }) });

test('a combined hall’s booking blocks the halls it stands on', async ({ page }) => {
  const { calendar, label } = shresthaDay();

  await atUtsav(page, MANAGER);
  await page.goto(calendar);

  // The Shrestha wedding has the Grand Hall that evening, so both its halls are taken too.
  const day = await openDay(page, label);

  await expect(slotRow(day, 'Grand Hall', 'Evening')).toContainText('Booked');
  await expect(slotRow(day, 'Grand Hall', 'Evening')).toContainText('Shrestha family · 1 waiting');
  await expect(slotRow(day, 'Shubha Hall', 'Evening')).toContainText('Taken');
  await expect(slotRow(day, 'Grand Hall', 'Morning')).toContainText('Free');
});

test('the address keeps the hall, the view and the day', async ({ page }) => {
  const { calendar, label } = shresthaDay();

  await atUtsav(page, MANAGER);
  await page.goto(calendar);
  await openDay(page, label);
  await page.keyboard.press('Escape');

  await expect(page).toHaveURL(/[?&]day=\d{4}-\d{2}-\d{2}/);
  await page.getByRole('radio', { name: 'Halls' }).click();
  await expect(page.getByRole('grid', { name: 'Halls by day' })).toBeVisible();
  await expect(page).toHaveURL(/[?&]view=halls/);

  // A link with the day in it opens that day's sheet.
  await page.reload();
  await expect(page.getByRole('dialog', { name: new RegExp(`^${label} · `) })).toBeVisible();
});

test('a manager holds a free slot for a family on the phone, then releases it', async ({
  page,
}) => {
  await atUtsav(page, MANAGER);
  // Next month, which the seed leaves empty, so the test never meets its bookings.
  await page.goto('/venue/calendar');
  await page.getByRole('link', { name: 'Next month' }).click();
  await expect(page).toHaveURL(/month=/);

  const heading = await page.getByRole('heading', { level: 1 }).textContent();
  const label = `5 ${heading ?? ''}`;
  const day = await openDay(page, label);

  await day.getByRole('button', { name: 'Hold Shubha Hall, Evening' }).click();

  const hold = page.getByRole('dialog', { name: 'Shubha Hall · Evening' });

  await hold.getByLabel('Family name').fill('Pandey family');
  await hold.getByLabel('Mobile').fill('9841234567');
  await hold.getByRole('button', { name: 'Log and hold' }).click();
  await expect(hold).toBeHidden();

  await expect(slotRow(day, 'Shubha Hall', 'Evening')).toContainText('Held');
  await slotRow(day, 'Shubha Hall', 'Evening').getByRole('link', { name: 'Pandey family' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Pandey family' })).toBeVisible();
  await expect(page.getByRole('link', { name: '+9779841234567' })).toBeVisible();
  await page.getByRole('button', { name: 'Release the hold' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Release the hold' }).click();
  await expect(page.getByText('Enquiry', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hold a date' })).toBeVisible();
});

test('a family is logged from a call with only a name', async ({ page }) => {
  await atUtsav(page, MANAGER);
  await page.goto('/venue/bookings');

  await expect(async () => {
    await page.getByRole('button', { name: 'Log enquiry' }).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await page.getByRole('dialog').getByLabel('Family name').fill('Joshi family');
  await page.getByRole('dialog').getByRole('button', { name: 'Log enquiry' }).click();

  await expect(page.getByRole('link', { name: /Joshi family/ })).toBeVisible();
});

test('a manager finds a family by name or number, and a state’s tab keeps the search', async ({
  page,
}) => {
  await atUtsav(page, MANAGER);
  await page.goto('/venue/bookings');

  const rows = page.getByRole('grid', { name: 'Bookings' }).getByRole('row');
  const search = page.getByRole('searchbox', { name: 'Family name or phone' });

  // The Shrestha wedding's number, as a manager would read it off a missed call.
  await search.fill('984 100 0001');
  await expect(rows.filter({ hasText: 'Shrestha family' })).toHaveCount(1);
  await expect(page).toHaveURL(/[?&]q=984/);
  await expect(rows.filter({ hasText: 'Karki family' })).toHaveCount(0);

  await page
    .getByRole('navigation', { name: 'Bookings by state' })
    .getByRole('link', { name: /^Held/ })
    .click();
  await expect(page).toHaveURL(/status=HELD/);
  await expect(page).toHaveURL(/q=984/);
  await expect(page.getByText('No bookings match')).toBeVisible();
});

test('finance reads the calendar and bookings but logs nothing', async ({ page }) => {
  const { calendar, label } = shresthaDay();

  await atUtsav(page, FINANCE);
  await page.goto(calendar);

  const day = await openDay(page, label);

  await expect(slotRow(day, 'Grand Hall', 'Morning')).toContainText('Free');
  await expect(day.getByRole('button', { name: /^Hold / })).toHaveCount(0);

  await page.goto('/venue/bookings');
  await expect(page.getByRole('link', { name: /Shrestha family/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log enquiry' })).toHaveCount(0);
});
