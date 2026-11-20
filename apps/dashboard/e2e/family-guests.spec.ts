import {
  clearTexts,
  DASHBOARD,
  expect,
  followLink,
  readText,
  signIn,
  STOREFRONT,
  test,
  type Page,
} from './support';

/**
 * A family's guests (doc 22, P2b; decisions 926 to 929): the host invites a household on their
 * page and sends it its link; the household says on its phone how many are coming, with no code;
 * the family's headcount and the venue's counts both move, and the venue's page names no
 * household. The seeded Karki reception at Utsav Party Palace, whose number the seed gives (the
 * Shresthas' is `family-page.spec.ts`'s, so the two never wait on one number's code). Screenshots
 * at 375 and 1440 pixels for the owner.
 */
const SHOTS = 'test-results/screenshots';
const MANAGER = { email: 'manager@mela.com', password: 'Admin@123' };
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1440, height: 900 };
/** The Karkis' number in the seed (`palace-bookings.ts`), as they would type it. */
const HOST = '9851000002';

test.use({ storageState: { cookies: [], origins: [] } });

async function atUtsav(page: Page) {
  await signIn(page, MANAGER);

  const response = await page.request.post(`${DASHBOARD}/v1/auth/organization/set-active`, {
    headers: { Origin: DASHBOARD },
    data: { organizationSlug: 'utsav-party-palace' },
  });

  expect(response.ok()).toBe(true);
}

/** Opens `/ne/f` and proves the host's number with the code texted to it. */
async function signInAsHost(page: Page) {
  const inbox = `977${HOST}@sms.localhost`;

  await clearTexts(page, inbox);
  await page.goto(`${STOREFRONT}/ne/f`);
  await page.getByLabel('मोबाइल नम्बर').fill(HOST);
  await page.getByRole('button', { name: 'मलाई कोड SMS गर्नुहोस्' }).click();
  await expect(page.getByLabel('SMS को कोड')).toBeVisible();
  await page.getByLabel('SMS को कोड').fill(await readText(page, inbox, /^(\d{6}) /));
  await expect(page.getByRole('heading', { level: 1, name: 'तपाईंका बुकिङ' })).toBeVisible();
}

/** The household's link, as the WhatsApp item of its Send menu writes it. */
async function householdLink(page: Page, name: string): Promise<string> {
  const menu = page.getByRole('button', { name: `${name} लाई लिङ्क पठाउनुहोस्` });

  await expect(async () => {
    await menu.click();
    await expect(page.getByRole('menuitem', { name: 'WhatsApp' })).toBeVisible({ timeout: 1_000 });
  }).toPass();

  const text = decodeURIComponent(
    (await page.getByRole('menuitem', { name: 'WhatsApp' }).getAttribute('href')) ?? '',
  );

  await page.keyboard.press('Escape');

  return /https?:\/\/\S+\/ne\/i\/[\w-]+#[\w-]+/.exec(text)?.[0] ?? '';
}

test('a family invites a household, which answers by its link, and the venue sees the count', async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);

  // The host, on their phone: the Karkis' reception and its guests.
  await page.setViewportSize(PHONE);
  await signInAsHost(page);
  await page
    .getByRole('link', { name: /Karki family/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Karki family' })).toBeVisible();

  const guests = page.getByRole('region', { name: 'पाहुना' });

  await expect(guests.getByText('Adhikari family, Chabahil', { exact: true })).toBeVisible();
  await expect(guests.getByText('4 जना आउने', { exact: false }).first()).toBeVisible();
  await page.screenshot({ fullPage: true, path: `${SHOTS}/p2b-family-guests-phone.png` });

  // A household invited, for three people, with no number: its link is sent by hand.
  const household = `Lama family ${String(Date.now()).slice(-4)}`;

  await guests.getByRole('button', { name: 'घर थप्नुहोस्' }).click();
  await guests.getByLabel('घर', { exact: true }).fill(household);
  await guests.getByRole('textbox', { name: 'निम्तो गरिएका मानिस' }).fill('3');
  await page.screenshot({ fullPage: true, path: `${SHOTS}/p2b-add-household-phone.png` });
  await guests.getByRole('button', { name: 'निम्तो दिनुहोस्' }).click();
  await expect(
    guests.getByText(`${household} लाई निम्तो गरियो।`, { exact: false }).first(),
  ).toBeVisible();

  const link = await householdLink(page, household);

  expect(link).toMatch(/\/ne\/i\//);

  // The household, on its own phone: no code, just how many are coming.
  const guest = await (await browser.newContext({ viewport: PHONE })).newPage();

  await guest.goto(link);
  await expect(
    guest.getByRole('heading', { level: 1, name: 'Karki family को निम्तो' }),
  ).toBeVisible();
  await guest.screenshot({ fullPage: true, path: `${SHOTS}/p2b-invitation-phone.png` });
  await guest.getByRole('textbox', { name: 'तपाईंहरूमध्ये कति जना आउनुहुन्छ?' }).fill('2');
  await guest.getByRole('button', { name: 'जवाफ पठाउनुहोस्' }).click();
  await expect(guest.getByText('धन्यवाद।', { exact: false })).toBeVisible();
  await guest.screenshot({ fullPage: true, path: `${SHOTS}/p2b-invitation-answered-phone.png` });
  await guest.setViewportSize(DESKTOP);
  await guest.screenshot({ fullPage: true, path: `${SHOTS}/p2b-invitation-desktop.png` });

  // Back on the host's phone: the headcount moved by the household's two.
  await page.reload();
  await expect(guests.getByText('6 जना आउने', { exact: false }).first()).toBeVisible();
  await expect(guests.getByText('3 मध्ये 2 जना आउने', { exact: false }).first()).toBeVisible();
  await page.setViewportSize(DESKTOP);
  await page.screenshot({ fullPage: true, path: `${SHOTS}/p2b-family-guests-desktop.png` });

  // The venue: the count on the booking, and no household's name anywhere on the page.
  const manager = await (await browser.newContext({ viewport: DESKTOP })).newPage();

  await atUtsav(manager);
  await manager.goto('/venue/bookings?q=Karki');
  await followLink(manager, manager.getByRole('link', { name: 'Karki family' }).first());
  await expect(manager.getByRole('heading', { level: 1, name: 'Karki family' })).toBeVisible();
  await expect(manager.getByText('6 coming').first()).toBeVisible();
  await expect(manager.getByText(household)).toHaveCount(0);
  await expect(manager.getByText('Adhikari family, Chabahil')).toHaveCount(0);
  await manager.screenshot({ fullPage: true, path: `${SHOTS}/p2b-venue-guests-desktop.png` });
  await manager.setViewportSize(PHONE);
  await manager.screenshot({ fullPage: true, path: `${SHOTS}/p2b-venue-guests-phone.png` });
});
