import type { APIRequestContext } from '@playwright/test';

import {
  API,
  DASHBOARD,
  expect,
  fillDateTime,
  followLink,
  STORAGE_STATE,
  test,
  type Page,
} from './support';

const SHOTS = 'test-results/screenshots';
const SUPPORT = { email: 'support@mela.com', password: 'Admin@123' };

/** Puts the hold back as seeded, so a test that failed halfway can't fail the next. */
async function resetHold(request: APIRequestContext) {
  await request.put(`${API}/platform/settings/payouts.holdDaysNew`, {
    headers: { origin: DASHBOARD },
    data: { value: 7, reason: 'Reset by the browser tests' },
  });
}

test.describe('Mela’s settings and notices, as a platform admin', () => {
  test.use({ storageState: STORAGE_STATE });

  test.afterEach(async ({ page }) => {
    await resetHold(page.request);
  });

  test('changes a setting after showing what changes and asking why', async ({ page }) => {
    await page.goto('/platform/settings');
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible({
      timeout: 20_000,
    });
    await page.screenshot({ fullPage: true, path: `${SHOTS}/b5-settings-desktop.png` });

    await page.getByRole('tab', { name: 'Holds and advances' }).click();
    await page.getByRole('button', { name: 'Change hold for new organisers' }).click();

    const sheet = page.getByRole('dialog', { name: 'Hold for new organisers' });

    await sheet.getByLabel('Days after the event ends').fill('8');
    await sheet.getByRole('button', { name: 'Review the change' }).click();
    await expect(sheet.getByRole('list', { name: 'What changes' })).toContainText(
      'Days after the event ends: 7 → 8',
    );
    await sheet.getByLabel('Why?').fill('Chargebacks rose among new organisers');
    await sheet.getByRole('button', { name: 'Save' }).click();

    await expect(
      page.getByRole('main').getByRole('listitem').filter({ hasText: 'Hold for new organisers' }),
    ).toContainText('Days after the event ends8');
  });

  test('publishes a notice for later, and ends it before it shows', async ({ page }) => {
    await page.goto('/platform/announcements');
    await page.getByRole('button', { name: 'New notice' }).click();

    const sheet = page.getByRole('dialog', { name: 'New notice to organisers' });
    const title = `Payout pause ${String(Date.now())}`;

    await sheet.getByLabel('Title in English').fill(title);
    await sheet.getByLabel('Message in English').fill('Payouts pause for an hour on Sunday night.');
    await sheet.getByLabel('Title in Nepali').fill('भुक्तानी रोकिने');
    await sheet.getByLabel('Message in Nepali').fill('आइतबार राति एक घण्टा भुक्तानी रोकिन्छ।');
    await fillDateTime(page, 'Shows from', '010120300900');
    await fillDateTime(page, 'Until', '020120300900');
    await sheet.getByLabel('Why?').fill('Telling organisers about the payout pause');
    await sheet.screenshot({ path: `${SHOTS}/b5-notice-form-desktop.png` });
    await sheet.getByRole('button', { name: 'Publish' }).click();

    const row = page.getByRole('main').getByRole('listitem').filter({ hasText: title });

    await expect(row).toContainText('Scheduled');
    await row.getByRole('button', { name: 'End now' }).click();
    await page.getByRole('alertdialog').getByLabel('Why?').fill('The payout pause was called off');
    await page.getByRole('alertdialog').getByRole('button', { name: 'End now' }).click();
    await expect(row).toContainText('Ended');
  });
});

async function signInAsSupport(page: Page) {
  await page.goto('/sign-in');
  await page.getByLabel('Email', { exact: true }).fill(SUPPORT.email);
  await page.getByLabel('Password').fill(SUPPORT.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/sign-in/);
}

test('a notice to one organisation shows on its dashboard until put away', async ({
  page,
  browser,
}) => {
  const admin = await browser.newContext({ storageState: STORAGE_STATE });
  const { items } = (await (
    await admin.request.get(`${API}/platform/organizations?q=lantern-rooms`)
  ).json()) as { items: { id: string }[] };
  const title = `Lantern notice ${String(Date.now())}`;

  await admin.request.post(`${API}/platform/announcements`, {
    headers: { origin: DASHBOARD },
    data: {
      titleEn: title,
      bodyEn: 'Your payouts move to weekly from Monday.',
      titleNe: 'साप्ताहिक भुक्तानी',
      bodyNe: 'सोमबारदेखि तपाईंको भुक्तानी साप्ताहिक हुन्छ।',
      severity: 'INFO',
      audience: 'ORGANIZATIONS',
      organizationIds: items.map(({ id }) => id),
      startsAt: new Date(Date.now() - 60_000).toISOString(),
      endsAt: new Date(Date.now() + 3_600_000).toISOString(),
      reason: 'Telling Lantern Rooms about weekly payouts',
    },
  });
  await admin.close();

  // Support viewing Lantern Rooms sees its dashboard, notices and all (decision 499).
  await signInAsSupport(page);
  await page.goto('/platform/organizations?q=lantern');
  await followLink(page, page.getByRole('link', { name: 'Lantern Rooms' }));
  await page.getByRole('button', { name: 'View as organiser' }).click();
  await page.getByRole('alertdialog').getByLabel('Why?').fill('Checking the weekly payout notice');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Open their dashboard' }).click();

  const notices = page.getByRole('region', { name: 'Notices from Mela' });

  await expect(notices).toContainText(title, { timeout: 20_000 });
  await page.screenshot({ path: `${SHOTS}/b5-notice-banner-desktop.png` });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: `${SHOTS}/b5-notice-banner-phone.png` });

  await notices.getByRole('button', { name: 'Dismiss' }).click();
  await page.reload();
  await expect(page.getByText(title)).toBeHidden();

  await page
    .getByRole('status')
    .filter({ hasText: 'as Mela staff' })
    .getByRole('button', { name: 'Exit' })
    .click();
});
