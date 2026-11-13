import AxeBuilder from '@axe-core/playwright';
import type { APIRequestContext } from '@playwright/test';

import { API, DASHBOARD, expect, followLink, STORAGE_STATE, test, type Page } from './support';

/** Seeded with no events, so a fee changed here reaches no other test's prices. */
const LANTERN = 'Lantern Rooms';
const HARBOUR = 'Harbour Sound Co.';
const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const SHOTS = 'test-results/screenshots';

type Described = { feeOverrides: { id: string; state: string }[] };

/** Ends any fee Lantern Rooms was left with, so a test that failed halfway can't fail the next. */
async function resetLantern(request: APIRequestContext) {
  const { items } = (await (
    await request.get(`${API}/platform/organizations?q=lantern-rooms`)
  ).json()) as { items: { id: string }[] };

  for (const { id } of items) {
    const { feeOverrides } = (await (
      await request.get(`${API}/platform/organizations/${id}/policy`)
    ).json()) as Described;

    for (const override of feeOverrides.filter(({ state }) => state !== 'ENDED')) {
      await request.post(`${API}/platform/organizations/${id}/fee-overrides/${override.id}/end`, {
        headers: { origin: DASHBOARD },
        data: { reason: 'Reset by the browser tests' },
      });
    }
  }
}

async function openOrganization(page: Page, name: string, query: string) {
  await page.goto(`/platform/organizations?q=${query}`);
  await followLink(page, page.getByRole('link', { name }));
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Terms with Mela' })).toBeVisible();
}

const terms = (page: Page) => page.locator('#organization-terms');

test.describe('an organisation’s terms in the platform console', () => {
  test.use({ storageState: STORAGE_STATE });

  test.beforeEach(async ({ page }) => {
    await resetLantern(page.request);
  });

  test('shows a seeded fee override, where each fee comes from, and passes axe', async ({
    page,
  }) => {
    await openOrganization(page, HARBOUR, 'harbour');

    await expect(
      terms(page).getByText('1.2% + £0.30, at most £4.00 a ticket').first(),
    ).toBeVisible();
    await expect(terms(page).getByText('In force')).toBeVisible();
    await expect(terms(page).getByText('Default').first()).toBeVisible();
    // The seeded override lets Harbour run more live events than the standard limit.
    await expect(terms(page).getByText('Set for it')).toBeVisible();
    // Every switch is on for an organisation nobody has changed (decision 498).
    await expect(terms(page).getByRole('heading', { name: 'Features' })).toBeVisible();
    await expect(terms(page).getByText('Guest lists')).toBeVisible();
    await terms(page).screenshot({ path: `${SHOTS}/b1-terms-desktop.png` });

    const { violations } = await new AxeBuilder({ page })
      .withTags(WCAG_AA)
      .include('#organization-terms')
      .analyze();

    expect(violations.map(({ id, help }) => `${id}: ${help}`)).toEqual([]);
  });

  test('adds a negotiated fee with a reason, then ends it', async ({ page }) => {
    await openOrganization(page, LANTERN, 'lantern');
    await terms(page).getByRole('button', { name: 'Add fee override' }).click();

    const sheet = page.getByRole('dialog', { name: `New fee for ${LANTERN}` });

    await sheet.getByLabel('Percent').fill('1');
    await sheet.getByLabel('Plus').fill('0.20');
    await sheet.getByLabel('At most').fill('3.00');
    await sheet.getByLabel('Why?').fill('Launch partner rate agreed on the phone');
    await sheet.screenshot({ path: `${SHOTS}/b1-fee-override-desktop.png` });
    await sheet.getByRole('button', { name: 'Add fee' }).click();

    await expect(terms(page).getByText('Override', { exact: true })).toBeVisible();
    await expect(terms(page).getByText('1% + £0.20, at most £3.00 a ticket').first()).toBeVisible();

    await terms(page).getByRole('button', { name: 'End now' }).click();

    const confirm = page.getByRole('alertdialog');

    await confirm.getByLabel('Why?').fill('The launch partner rate is over now');
    await confirm.getByRole('button', { name: 'End now' }).click();

    await expect(terms(page).getByText('Ended')).toBeVisible();
    await page.getByRole('tab', { name: 'History' }).click();
    await expect(page.getByText('Ended a fee override for').first()).toBeVisible();
  });

  test('works at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openOrganization(page, HARBOUR, 'harbour');
    await terms(page).scrollIntoViewIfNeeded();
    await terms(page).screenshot({ path: `${SHOTS}/b1-terms-phone.png` });

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

    expect(overflow).toBeLessThanOrEqual(0);
  });
});
