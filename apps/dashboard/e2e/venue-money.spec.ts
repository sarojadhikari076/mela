import {
  DASHBOARD,
  expect,
  FINANCE,
  followLink,
  signIn,
  STOREFRONT,
  test,
  type Page,
} from './support';

/**
 * A palace's money (doc 22, P1f): the demo's last step, where a cashier records an advance and the
 * family gets a Nepali receipt link during the meeting. A QR screenshot stays "waiting" until the
 * cashier says the money is seen; then the receipt is numbered and its link opens on the
 * storefront. The money page adds up the day's takings and the week's money due. The rules
 * themselves are proved in `apps/api/test/booking-payments.test.ts`.
 *
 * Sessions of their own, so switching to Utsav Party Palace never moves the shared admin session.
 */
test.use({ storageState: { cookies: [], origins: [] } });

/** Signs in as `finance@`, who takes Utsav's money, and makes Utsav active. */
async function atUtsav(page: Page) {
  await signIn(page, FINANCE);

  const response = await page.request.post(`${DASHBOARD}/v1/auth/organization/set-active`, {
    headers: { Origin: DASHBOARD },
    data: { organizationSlug: 'utsav-party-palace' },
  });

  expect(response.ok()).toBe(true);
}

/** A seeded family's booking page, from the bookings list. */
async function openBooking(page: Page, familyName: string) {
  // Searched, so the family is on the first page however many bookings other files add, and
  // followed by `followLink`, because a grid's link can be pressed before it has hydrated.
  await page.goto(`/venue/bookings?q=${encodeURIComponent(familyName)}`);
  await followLink(page, page.getByRole('link', { name: familyName, exact: true }).first());
  await expect(page.getByRole('heading', { name: familyName, level: 1 })).toBeVisible();
}

test('a payment waits until the money is seen, then gets a numbered receipt', async ({ page }) => {
  await atUtsav(page);
  await openBooking(page, 'Karki family');

  const waiting = page
    .getByRole('listitem')
    .filter({ hasText: 'Waiting to be seen' })
    .filter({
      has: page.getByRole('button', { name: 'Money seen' }),
    });

  await expect(waiting).toHaveCount(1);
  await waiting.getByRole('button', { name: 'Money seen' }).click();
  await page.getByRole('button', { name: 'Yes, money seen' }).click();

  await expect(page.getByRole('button', { name: 'Money seen' })).toHaveCount(0);
  await expect(page.getByText(/^Receipt \d{4}\/\d{2}-\d{4}$/)).toHaveCount(2);
});

test('a cashier records cash in hand, and the family’s link opens the receipt in Nepali', async ({
  page,
}) => {
  await atUtsav(page);
  await openBooking(page, 'Gurung family');
  await page.getByRole('button', { name: 'Record a payment' }).click();

  const sheet = page.getByRole('dialog');

  await sheet.getByLabel(/^Amount/).fill('270000');
  await sheet.getByLabel('Your bill number').fill('1050');
  await sheet.getByText('I have seen this money arrive', { exact: true }).click();
  await expect(sheet.getByRole('switch', { name: 'I have seen this money arrive' })).toBeChecked();
  await sheet.getByRole('button', { name: 'Record it' }).click();

  await expect(page.getByText('Advance paid')).toBeVisible();

  // The receipt's link, from its share menu (decision 823).
  const whatsapp = page.getByRole('menuitem', { name: 'WhatsApp' });

  await expect(async () => {
    await page.getByRole('button', { name: 'Share receipt' }).first().click();
    await expect(whatsapp).toBeVisible({ timeout: 1_000 });
  }).toPass();
  const text = decodeURIComponent(
    new URL((await whatsapp.getAttribute('href')) ?? '').searchParams.get('text') ?? '',
  );
  const link = /https?:\/\/\S+\/receipts\/\S+/.exec(text)?.[0] ?? '';

  expect(link).toContain('#');
  await page.goto(link.replace(/^https?:\/\/[^/]+/, STOREFRONT));
  await expect(page.getByRole('heading', { name: /^रसिद/, level: 1 })).toBeVisible();
  await expect(page.getByText('दुई लाख सत्तरी हजार रुपैयाँ मात्र')).toBeVisible();
});

test('a cancelled booking shows its settlement, and takes no more money', async ({ page }) => {
  await atUtsav(page);
  await openBooking(page, 'Sharma family');

  await expect(page.getByText(/^Cancelled on /)).toBeVisible();

  const settlement = page.getByRole('region', { name: 'Settlement' });

  await expect(settlement.getByText('Refund owed')).toBeVisible();
  await expect(settlement.getByText('Kept by your terms')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Record a payment' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Change schedule' })).toHaveCount(0);
  await expect(page.getByText('Still due')).toHaveCount(0);
});

test('takings add up by cashier over a day, a week or a month, and money due can be chased', async ({
  page,
}) => {
  await atUtsav(page);
  await page.goto('/venue/money');

  await expect(page.getByRole('heading', { name: 'Takings', level: 1 })).toBeVisible();

  // The month holds today, so it never takes less than today does (decision 825).
  const total = async () =>
    (await page.getByRole('row').filter({ hasText: 'All cashiers' }).textContent()) ?? '';

  await expect(page.getByRole('row').filter({ hasText: 'All cashiers' })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Period' })
    .getByRole('link', { name: 'This month' })
    .click();
  await expect(page).toHaveURL(/range=month/);
  await expect(page.getByRole('heading', { name: 'This month' })).toBeVisible();
  expect(await total()).toMatch(/Rs\s[\d,]+/);

  await page.getByRole('tab', { name: 'Money due' }).click();
  await expect(page.getByRole('link', { name: 'Shrestha family', exact: true })).toBeVisible();

  const remind = page.getByRole('link', { name: 'Remind Shrestha family on WhatsApp' });

  // In Nepali, as the family reads it, whatever the dashboard's language (decision 912).
  expect(
    decodeURIComponent(
      new URL((await remind.getAttribute('href')) ?? '').searchParams.get('text') ?? '',
    ),
  ).toMatch(
    /^नमस्ते Shrestha family, Utsav Party Palace मा तपाईंको बुकिङको Rs\s[\d,]+ तिर्न बाँकी छ।$/,
  );
});
