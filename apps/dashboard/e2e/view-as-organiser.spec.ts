import { expect, followLink, test, type Page } from './support';

/** Support, not the shared admin session, so viewing can't move other tests' organisation. */
const SUPPORT = { email: 'support@mela.com', password: 'Admin@123' };
const HARBOUR = 'Harbour Sound Co.';
const SHOTS = 'test-results/screenshots';

async function signInAsSupport(page: Page) {
  await page.goto('/sign-in');
  await page.getByLabel('Email', { exact: true }).fill(SUPPORT.email);
  await page.getByLabel('Password').fill(SUPPORT.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/sign-in/);
}

test('support views an organisation read only, and exits back to the console', async ({ page }) => {
  await signInAsSupport(page);
  await page.goto('/platform/organizations?q=harbour');
  await followLink(page, page.getByRole('link', { name: HARBOUR }));
  await expect(page.getByRole('heading', { level: 1, name: HARBOUR })).toBeVisible({
    timeout: 20_000,
  });

  await page.getByRole('button', { name: 'View as organiser' }).click();

  const dialog = page.getByRole('alertdialog');

  await dialog.getByLabel('Why?').fill('They say their event page shows no tickets');
  await dialog.getByRole('button', { name: 'Open their dashboard' }).click();

  const banner = page.getByRole('status').filter({ hasText: 'as Mela staff' });

  await expect(banner).toContainText(`Viewing ${HARBOUR} as Mela staff`, { timeout: 20_000 });
  await page.screenshot({ path: `${SHOTS}/b4-viewing-desktop.png` });

  await page.goto('/events');
  await expect(page.getByText('Harbour Lights Weekender').first()).toBeVisible();

  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: `${SHOTS}/b4-viewing-phone.png` });
  await page.setViewportSize({ width: 1280, height: 800 });

  await banner.getByRole('button', { name: 'Exit' }).click();
  await expect(page).toHaveURL(/\/platform\/organizations\//);
  await expect(page.getByText('Stopped viewing').first()).toBeVisible();
});
