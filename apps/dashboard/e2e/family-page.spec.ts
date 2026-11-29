import { randomInt } from 'node:crypto';

import { openFunctionTab, signInToMe, storefrontUrl } from './me-support';
import { DASHBOARD, expect, followLink, signIn, test, type Page } from './support';

/**
 * The family's page (doc 22, P2a; decisions 922 to 925), now a function's Booking and People tabs
 * in `/me` (decision 1125, ADR 0015), as a palace and a family use it: the manager shares the page from the
 * booking into WhatsApp, the host opens it on their phone and signs in by a code to the number the
 * venue has, sees the money and receipts, and trusts a relative, who signs in by their own number
 * and sees only what the host chose. Removing the relative shuts them out on their next tap. The
 * seeded Shrestha family's wedding at Utsav Party Palace, whose number the seed gives;
 * screenshots of each new screen at 375 and 1440 pixels for the owner.
 */
const SHOTS = 'test-results/screenshots';
const MANAGER = { email: 'manager@mela.com' };
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1440, height: 900 };
/** The Shresthas' number in the seed (`palace-bookings.ts`), as they would type it. */
const HOST = '9841000001';

test.use({ storageState: { cookies: [], origins: [] } });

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

  return /https?:\/\/\S+\/ne\/(?:f|me\/functions)\/[\w-]+/.exec(text)?.[0] ?? '';
}

test('a family opens their booking in /me by a code, trusts a relative, and takes it back', async ({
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

  expect(link).toMatch(/\/ne\/(?:f|me\/functions)\//);
  await page.setViewportSize(PHONE);
  await page.screenshot({ fullPage: true, path: `${SHOTS}/p2a-booking-share-phone.png` });

  // The host, on their phone: the shared link opens the function's booking in /me, signed in
  // on the way by a code to the number the venue has (decisions 1124 and 1125).
  const host = await (await browser.newContext({ viewport: PHONE })).newPage();

  await host.goto(link);
  await host.waitForURL(/\/sign-in/);
  await host.screenshot({ fullPage: true, path: `${SHOTS}/a3-booking-sign-in-phone.png` });
  await signInToMe(host, { mobile: HOST }, { language: 'ne' });
  // The link opens the function, and its Booking tab is the venue's page for the family.
  await host.waitForURL(/\/me\/functions\/[\w-]+(\/booking)?$/);
  await openFunctionTab(host, 'बुकिङ');

  // Their wedding: the hall and the day, the money and the receipts.
  await expect(host.getByRole('heading', { level: 2, name: 'Shrestha family' })).toBeVisible();
  await expect(host.getByRole('heading', { name: 'भुक्तानी' })).toBeVisible();
  await expect(host.getByRole('heading', { name: 'रसिदहरू' })).toBeVisible();
  await host.screenshot({ fullPage: true, path: `${SHOTS}/a3-booking-phone.png` });
  await host.setViewportSize(DESKTOP);
  await host.screenshot({ fullPage: true, path: `${SHOTS}/a3-booking-desktop.png` });
  await host.setViewportSize(PHONE);

  // The people they trust, on the People tab; the host trusts a relative, not with the money.
  await openFunctionTab(host, 'मानिस');
  await expect(host.getByText('Anish Shrestha')).toBeVisible();
  await expect(host.getByText('Ramesh Shrestha')).toHaveCount(0);

  const relative = `986${String(randomInt(1_000_000, 9_999_999))}`;

  await host.getByRole('button', { name: 'कसैलाई थप्नुहोस्' }).click();
  await host.getByLabel('उहाँको नाम').fill('Mina Maiju');
  await host
    .getByRole('form', { name: 'भरोसाको मानिस थप्नुहोस्' })
    .getByLabel('मोबाइल नम्बर')
    .fill(relative);
  await host.screenshot({ fullPage: true, path: `${SHOTS}/a3-add-delegate-phone.png` });
  await host.getByRole('button', { name: 'थप्नुहोस्', exact: true }).click();
  await expect(host.getByText('Mina Maiju ले अब यो पेज खोल्न सक्नुहुन्छ।').first()).toBeVisible();

  // The relative, on their own phone, signed in by their own number: the booking, no money.
  const guest = await (await browser.newContext({ viewport: PHONE })).newPage();

  await guest.goto(link);
  // Signed out, the link sends them to sign in and back; waited for, or the helper's own trip to
  // the sign-in page would bring them back to Home instead.
  await guest.waitForURL(/\/sign-in/);
  await signInToMe(guest, { mobile: relative }, { language: 'ne' });
  await guest.waitForURL(/\/me\/functions\/[\w-]+(\/booking)?$/);
  await openFunctionTab(guest, 'बुकिङ');
  await expect(guest.getByRole('heading', { level: 2, name: 'Shrestha family' })).toBeVisible();
  await expect(guest.getByText('मुख्य व्यक्तिले भुक्तानी तपाईंसँग बाँडेका छैनन्।')).toBeVisible();
  await expect(guest.getByRole('heading', { name: 'भुक्तानी' })).toHaveCount(0);
  await guest.screenshot({ fullPage: true, path: `${SHOTS}/a3-delegate-booking-phone.png` });

  // The host takes it back, and the relative's next tap finds nothing.
  await host.getByRole('button', { name: 'Mina Maiju लाई हटाउनुहोस्' }).click();
  await expect(host.getByText('Mina Maiju ले अब यो पेज खोल्न सक्नुहुन्न।').first()).toBeVisible();
  await guest.reload();
  await expect(guest.getByRole('heading', { name: 'भेटिएन' })).toBeVisible();
  await expect(guest.getByText('यो तपाईंले खोल्ने होइन, वा हटिसकेको छ।')).toBeVisible();

  // Every function the host's number reaches, the wedding among them.
  await host.goto(storefrontUrl('/me/functions', 'ne'));
  await expect(host.getByRole('link', { name: /विवाह|Shrestha/ }).first()).toBeVisible();
  await host.screenshot({ fullPage: true, path: `${SHOTS}/a3-functions-palace-phone.png` });
});
