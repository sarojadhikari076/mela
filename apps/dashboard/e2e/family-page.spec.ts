import { randomInt } from 'node:crypto';

import {
  clearTexts,
  DASHBOARD,
  expect,
  followLink,
  readText,
  signIn,
  test,
  type Page,
} from './support';

/**
 * The family's page (doc 22, P2a; decisions 922 to 925), as a palace and a family use it: the
 * manager shares the page from the booking into WhatsApp, the host opens it on their phone with a
 * code texted to the number the venue has, sees the money and receipts, and trusts a relative,
 * who opens it with their own code and sees only what the host chose. Removing the relative shuts
 * them out on their next tap. The seeded Shrestha family's wedding at Utsav Party Palace, whose
 * number the seed gives; screenshots of each new screen at 375 and 1440 pixels for the owner.
 */
const SHOTS = 'test-results/screenshots';
const MANAGER = { email: 'manager@mela.com', password: 'Admin@123' };
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1440, height: 900 };
/** The Shresthas' number in the seed (`palace-bookings.ts`), as they would type it. */
const HOST = '9841000001';

test.use({ storageState: { cookies: [], origins: [] } });

const inbox = (mobile: string) => `977${mobile}@sms.localhost`;

async function atUtsav(page: Page) {
  await signIn(page, MANAGER);

  const response = await page.request.post(`${DASHBOARD}/v1/auth/organization/set-active`, {
    headers: { Origin: DASHBOARD },
    data: { organizationSlug: 'utsav-party-palace' },
  });

  expect(response.ok()).toBe(true);
}

/** The family's link, as the manager's WhatsApp share writes it. */
async function sharedLink(page: Page): Promise<string> {
  await expect(async () => {
    await page.getByRole('button', { name: 'Share their page' }).click();
    await expect(page.getByRole('menuitem', { name: 'WhatsApp' })).toBeVisible({ timeout: 1_000 });
  }).toPass();

  const text = decodeURIComponent(
    (await page.getByRole('menuitem', { name: 'WhatsApp' }).getAttribute('href')) ?? '',
  );

  await page.keyboard.press('Escape');

  return /https?:\/\/\S+\/ne\/f\/[\w-]+/.exec(text)?.[0] ?? '';
}

/** Proves `mobile` on the family's page in Nepali, with the code texted to it. */
async function prove(page: Page, mobile: string) {
  await clearTexts(page, inbox(mobile));
  await page.getByLabel('मोबाइल नम्बर').fill(mobile);
  await page.getByRole('button', { name: 'मलाई कोड SMS गर्नुहोस्' }).click();
  await expect(page.getByLabel('SMS को कोड')).toBeVisible();
  await page.getByLabel('SMS को कोड').fill(await readText(page, inbox(mobile), /^(\d{6}) /));
}

test('a family opens their page by a code, trusts a relative, and takes it back', async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);

  // The manager, at the booking: the family's page, shared into WhatsApp.
  await page.setViewportSize(DESKTOP);
  await atUtsav(page);
  await page.goto('/venue/bookings?q=Shrestha');
  await followLink(page, page.getByRole('link', { name: 'Shrestha family' }).first());
  await expect(page.getByRole('heading', { level: 1, name: 'Shrestha family' })).toBeVisible();
  await expect(page.getByText('Family’s page')).toBeVisible();
  await page.screenshot({ fullPage: true, path: `${SHOTS}/p2a-booking-share-desktop.png` });

  const link = await sharedLink(page);

  expect(link).toMatch(/\/ne\/f\//);
  await page.setViewportSize(PHONE);
  await page.screenshot({ fullPage: true, path: `${SHOTS}/p2a-booking-share-phone.png` });

  // The host, on their phone: the page asks for their number, then a code.
  const host = await (await browser.newContext({ viewport: PHONE })).newPage();

  await host.goto(link);
  await expect(host.getByRole('heading', { level: 1, name: 'तपाईंको बुकिङ' })).toBeVisible();
  await host.screenshot({ fullPage: true, path: `${SHOTS}/p2a-family-gate-phone.png` });
  await prove(host, HOST);

  // Their wedding: the day in BS, the money, the receipts, and the people they trust.
  await expect(host.getByRole('heading', { level: 1, name: 'Shrestha family' })).toBeVisible();
  await expect(host.getByRole('heading', { name: 'भुक्तानी' })).toBeVisible();
  await expect(host.getByRole('heading', { name: 'रसिदहरू' })).toBeVisible();
  await expect(host.getByText('Anish Shrestha')).toBeVisible();
  await expect(host.getByText('Ramesh Shrestha')).toHaveCount(0);
  await host.screenshot({ fullPage: true, path: `${SHOTS}/p2a-family-page-phone.png` });
  await host.setViewportSize(DESKTOP);
  await host.screenshot({ fullPage: true, path: `${SHOTS}/p2a-family-page-desktop.png` });
  await host.setViewportSize(PHONE);

  // The host trusts a relative with the function, not the money.
  const relative = `986${String(randomInt(1_000_000, 9_999_999))}`;

  await host.getByRole('button', { name: 'कसैलाई थप्नुहोस्' }).click();
  await host.getByLabel('उहाँको नाम').fill('Mina Maiju');
  await host
    .getByRole('form', { name: 'भरोसाको मानिस थप्नुहोस्' })
    .getByLabel('मोबाइल नम्बर')
    .fill(relative);
  await host.screenshot({ fullPage: true, path: `${SHOTS}/p2a-add-delegate-phone.png` });
  await host.getByRole('button', { name: 'थप्नुहोस्', exact: true }).click();
  await expect(host.getByText('Mina Maiju ले अब यो पेज खोल्न सक्नुहुन्छ।').first()).toBeVisible();

  // The relative, on their own phone, with their own code: the function, and no money.
  const guest = await (await browser.newContext({ viewport: PHONE })).newPage();

  await guest.goto(link);
  await prove(guest, relative);
  await expect(guest.getByRole('heading', { level: 1, name: 'Shrestha family' })).toBeVisible();
  await expect(guest.getByText('Mina Maiju को रूपमा', { exact: false })).toBeVisible();
  await expect(guest.getByText('मुख्य व्यक्तिले भुक्तानी तपाईंसँग बाँडेका छैनन्।')).toBeVisible();
  await expect(guest.getByRole('heading', { name: 'भुक्तानी' })).toHaveCount(0);
  await guest.screenshot({ fullPage: true, path: `${SHOTS}/p2a-delegate-page-phone.png` });

  // The host takes it back, and the relative's next tap finds nothing.
  await host.getByRole('button', { name: 'Mina Maiju लाई हटाउनुहोस्' }).click();
  await expect(host.getByText('Mina Maiju ले अब यो पेज खोल्न सक्नुहुन्न।').first()).toBeVisible();
  await guest.reload();
  await expect(guest.getByText('यो नम्बरमा यस्तो बुकिङ छैन')).toBeVisible();

  // Every function the host's number reaches, and signing out of this phone.
  await host.goto(link.replace(/\/f\/[\w-]+$/, '/f'));
  await expect(host.getByRole('heading', { level: 1, name: 'तपाईंका बुकिङ' })).toBeVisible();
  await host.screenshot({ fullPage: true, path: `${SHOTS}/p2a-family-list-phone.png` });
  await host.setViewportSize(DESKTOP);
  await host.screenshot({ fullPage: true, path: `${SHOTS}/p2a-family-list-desktop.png` });
  await host.getByRole('button', { name: 'बाहिर निस्कनुहोस्' }).click();
  await expect(host.getByText('हामी SMS मा कोड पठाउँछौं।', { exact: false })).toBeVisible();

  // Signed out, the booking's own link asks for a code again.
  await host.goto(link);
  await expect(host.getByLabel('मोबाइल नम्बर')).toBeVisible();
  await host.screenshot({ fullPage: true, path: `${SHOTS}/p2a-family-gate-desktop.png` });
});
