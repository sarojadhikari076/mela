import { signInToMe, storefrontUrl } from './me-support';
import { DASHBOARD, expect, signIn, type Page } from './support';

/**
 * The family pack's browser steps (doc 22, P2b and P2c): a host signing in to `/me` by their number,
 * a household's link from its Send menu, and the venue's manager at Utsav Party Palace.
 */
const MANAGER = { email: 'manager@mela.com' };
export const PHONE = { width: 375, height: 812 };
export const DESKTOP = { width: 1440, height: 900 };

/** Signs in and makes Utsav the active organisation, as its switcher would. */
export async function atUtsav(page: Page, account = MANAGER) {
  await signIn(page, account);

  const response = await page.request.post(`${DASHBOARD}/v1/auth/organization/set-active`, {
    headers: { Origin: DASHBOARD },
    data: { organizationSlug: 'utsav-party-palace' },
  });

  expect(response.ok()).toBe(true);

  return ((await response.json()) as { id: string }).id;
}

/**
 * Signs in on the storefront by the host's number, in Nepali, and opens their palace booking's
 * function in `/me` (decision 1125, ADR 0015), whose title is the family's name.
 */
export async function openAsHost(page: Page, host: string, family: string) {
  // Locked by number: P2c's two specs sign in as the Bhattarais at once in a parallel run.
  await signInToMe(page, { mobile: host }, { next: '/me/functions', language: 'ne' });
  await page.waitForURL(storefrontUrl('/me/functions', 'ne'));
  await page.getByRole('link', { name: family }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: family })).toBeVisible();
}

/** The household's link, as the WhatsApp item of its Send menu writes it. */
export async function householdLink(page: Page, name: string): Promise<string> {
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
