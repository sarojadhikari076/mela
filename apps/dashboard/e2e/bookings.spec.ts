import { addDays, bikramSambatMonth, bikramSambatOfDate, dateInNepal } from '@mela/i18n';

import { DASHBOARD, expect, FINANCE, signIn, test, type Page } from './support';

/**
 * A palace's calendar and bookings (doc 22, P1d). The demo the December visits rest on: a manager
 * answers whether a date is free from the calendar, holds it for the family on the phone in the
 * same sheet, and the hold can be released from the booking. The database's refusal of a double
 * booking is proved in `apps/api/test/bookings.test.ts`; here, that the screens say what it holds.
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
 * (`seed/palace-bookings.ts`), so the month and the cells' names are worked out the same way.
 */
function shresthaDay() {
  const day = bikramSambatOfDate(addDays(dateInNepal(new Date()), 10));

  if (!day) {
    throw new Error('Today is outside the Bikram Sambat table');
  }

  const { year, month } = day;

  return {
    calendar: `/venue/calendar?year=${String(year)}&month=${String(month)}`,
    label: `${String(day.day)} ${bikramSambatMonth(month)} ${String(year)}`,
  };
}

/** A calendar cell, named for its day, hall, shift and state, such as "12 Mangsir 2083, …". */
const cell = (page: Page, name: RegExp) => page.getByRole('button', { name }).first();

/**
 * Opens a slot's sheet, pressing again until it shows: the calendar is the route's own client
 * component, so a press before it hydrates is lost (`chooseTab` in support has the same note).
 */
async function openSlot(page: Page, name: RegExp) {
  await expect(async () => {
    await cell(page, name).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1_000 });
  }).toPass();
}

test('a combined hall’s booking blocks the halls it stands on', async ({ page }) => {
  const { calendar, label } = shresthaDay();
  const named = (rest: string) => new RegExp(`^${label}, ${rest}$`);

  await atUtsav(page, MANAGER);
  await page.goto(calendar);

  // The Shrestha wedding has the Grand Hall that evening, so both its halls are taken too.
  await expect(cell(page, named('Grand Hall, Evening: Booked'))).toBeVisible();
  await expect(cell(page, named('Shubha Hall, Evening: Taken'))).toBeVisible();
  await expect(cell(page, named('Grand Hall, Morning: Free'))).toBeVisible();

  await openSlot(page, named('Grand Hall, Evening: Booked'));
  await expect(page.getByText('Booked by Shrestha family')).toBeVisible();
  await expect(page.getByText('1 family waiting')).toBeVisible();
});

test('a manager holds a free slot for a family on the phone, then releases it', async ({
  page,
}) => {
  await atUtsav(page, MANAGER);
  // Next month, which the seed leaves empty, so the test never meets its bookings.
  await page.goto('/venue/calendar');
  await page.getByRole('link', { name: 'Next month' }).click();
  await expect(page).toHaveURL(/month=/);

  await openSlot(page, /, Shubha Hall, Evening: Free$/);
  await page.getByLabel('Family name').fill('Pandey family');
  await page.getByLabel('Mobile').fill('9841234567');
  await page.getByRole('button', { name: 'Log and hold' }).click();

  await expect(cell(page, /, Shubha Hall, Evening: Held$/)).toBeVisible();
  await openSlot(page, /, Shubha Hall, Evening: Held$/);
  await expect(page.getByText(/^Held for Pandey family until/)).toBeVisible();
  await page.getByRole('link', { name: 'Open Pandey family’s booking' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Pandey family' })).toBeVisible();
  await expect(page.getByRole('link', { name: '+9779841234567' })).toBeVisible();
  await page.getByRole('button', { name: 'Release the hold' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Release the hold' }).click();
  await expect(page.getByText('Enquiry', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hold a slot' })).toBeVisible();
});

test('a family is logged from a call with only a name', async ({ page }) => {
  await atUtsav(page, MANAGER);
  await page.goto('/venue/bookings');

  await expect(async () => {
    await page.getByRole('button', { name: 'Log enquiry' }).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await page.getByLabel('Family name').fill('Joshi family');
  await page.getByRole('dialog').getByRole('button', { name: 'Log enquiry' }).click();

  await expect(page.getByRole('link', { name: /Joshi family/ })).toBeVisible();
});

test('finance reads the calendar and bookings but logs nothing', async ({ page }) => {
  const { calendar, label } = shresthaDay();

  await atUtsav(page, FINANCE);
  await page.goto(calendar);

  await openSlot(page, new RegExp(`^${label}, Grand Hall, Morning: Free$`));
  await expect(page.getByRole('dialog').getByText(new RegExp(`^${label} · `))).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log and hold' })).toHaveCount(0);

  await page.goto('/venue/bookings');
  await expect(page.getByRole('link', { name: /Shrestha family/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log enquiry' })).toHaveCount(0);
});
