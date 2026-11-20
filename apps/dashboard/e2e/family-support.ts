import { DASHBOARD, expect, proveFamilyNumber, signIn, STOREFRONT, type Page } from './support';

/**
 * The family pack's browser steps (doc 22, P2b and P2c): a host proving their number on `/ne/f`,
 * a household's link from its Send menu, and the venue's manager at Utsav Party Palace.
 */
const MANAGER = { email: 'manager@mela.com', password: 'Admin@123' };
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

/** Opens `/ne/f` and proves the host's number, as they would type it, with the code texted. */
export async function signInAsHost(page: Page, host: string) {
  await page.goto(`${STOREFRONT}/ne/f`);
  // Locked by number: P2c's two specs prove the Bhattarais' at once in a parallel run.
  await proveFamilyNumber(page, host);
  await expect(page.getByRole('heading', { level: 1, name: 'तपाईंका बुकिङ' })).toBeVisible();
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
