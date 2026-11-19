import { clearTexts, DASHBOARD, expect, readText, signIn, test, type Page } from './support';

/**
 * A booking's quote (doc 22, P1e). The demo the visits rest on: the manager prices a held booking
 * from the card, shares the Nepali link, and the family accepts it on their phone with the code
 * texted to the number the venue has. The seed gives the held Gurung wedding an open quote.
 *
 * A session of its own, so switching to Utsav Party Palace never moves the shared admin session.
 */
test.use({ storageState: { cookies: [], origins: [] } });

const MANAGER = { email: 'manager@mela.com', password: 'Admin@123' };
/** The Gurung family's seeded number, which Mailpit receives texts for. */
const GURUNG_INBOX = '9779861000004@sms.localhost';

async function atUtsav(page: Page) {
  await signIn(page, MANAGER);

  const response = await page.request.post(`${DASHBOARD}/v1/auth/organization/set-active`, {
    headers: { Origin: DASHBOARD },
    data: { organizationSlug: 'utsav-party-palace' },
  });

  expect(response.ok()).toBe(true);
}

/**
 * Opens a family's booking from the list, pressing again until its page shows: the list is a
 * `DataGrid`, the route's own client component, so a press before it hydrates can be lost.
 */
async function openBooking(page: Page, family: string) {
  const heading = page.getByRole('heading', { level: 1, name: `${family} family` });

  await expect(async () => {
    await page
      .getByRole('link', { name: new RegExp(`${family} family`) })
      .first()
      .click({ timeout: 2_000 });
    await expect(heading).toBeVisible({ timeout: 3_000 });
  }).toPass();
}

test('a manager prices a quote, and the family accepts it with the code texted to them', async ({
  page,
}) => {
  await atUtsav(page);
  await page.goto('/venue/bookings');
  await openBooking(page, 'Gurung');

  // The seeded quote, then a new one from the same choices, which replaces it, link and all.
  await expect(page.getByText('Total, all in')).toBeVisible();

  const whatsapp = page.getByRole('link', { name: 'WhatsApp' });
  const seeded = await whatsapp.getAttribute('href');

  await expect(async () => {
    await page.getByRole('button', { name: 'New quote' }).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await page.getByRole('dialog').getByRole('button', { name: 'Make a quote' }).click();
  await expect(page.getByText('Quote made')).toBeVisible();
  await expect(whatsapp).not.toHaveAttribute('href', seeded ?? '');

  // The family's link, as WhatsApp would carry it.
  const shared = decodeURIComponent((await whatsapp.getAttribute('href')) ?? '');
  const link = /https?:\/\/\S+#[\w-]+/.exec(shared)?.[0] ?? '';

  expect(link).toMatch(/\/ne\/q\//);

  const bookingPage = page.url();

  await clearTexts(page, GURUNG_INBOX);
  await page.goto(link);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Gurung family');
  await expect(page.getByText(/भ्याट|VAT|पूरा मूल्य/)).toBeVisible();

  // The page is the route's own client component: a press before it hydrates is lost.
  await expect(async () => {
    await page.getByRole('button', { name: 'यो कोटेसन स्वीकार गर्नुहोस्' }).click();
    await expect(page.getByLabel('SMS को कोड')).toBeVisible({ timeout: 1_000 });
  }).toPass();

  const code = await readText(page, GURUNG_INBOX, /^(\d{6}) is your Mela code to accept/);

  await page.getByLabel('SMS को कोड').fill(code);
  await page.getByRole('button', { name: 'स्वीकार गर्नुहोस्', exact: true }).click();
  await expect(page.getByText('तपाईंले यो कोटेसन स्वीकार गर्नुभयो')).toBeVisible();

  await page.goto(bookingPage);
  await expect(page.getByText(/Accepted by SMS code/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'New quote' })).toHaveCount(0);
});

test('a manager sends a confirmed family a new plate count as a quote', async ({ page }) => {
  await atUtsav(page);
  await page.goto('/venue/bookings?status=CONFIRMED');
  await openBooking(page, 'Shrestha');

  await expect(async () => {
    await page.getByRole('button', { name: 'Change plates' }).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await page.getByLabel('Plates').fill('700');
  await page.getByRole('dialog').getByRole('button', { name: 'Send the new count' }).click();
  await expect(page.getByText('New count sent as a quote')).toBeVisible();

  // The new count waits for the family as a quote; the booking stays confirmed meanwhile.
  await expect(page.getByText(/× 700 at/)).toBeVisible();
  await expect(page.getByText('Confirmed', { exact: true })).toBeVisible();
});
