import { secretFrom, totpCode } from '../../api/test/support/totp';

import { expect, test, type Page } from './support';

const PASSWORD = 'e2e-only-test-password';

/** A new person, because turning 2FA on for a shared account would change everyone's sign-in. */
async function signUp(page: Page): Promise<string> {
  const email = `e2e-2fa-${String(Date.now())}@example.com`;

  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill('Two Step');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/organizations/new');

  return email;
}

async function signInWithPassword(page: Page, email: string) {
  await page.goto('/sign-in');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/sign-in/verify');
  // The code field submits itself when it's full, which needs the page to have hydrated.
  await expect(
    page.getByRole('button', { name: 'Lost your phone? Use a backup code' }),
  ).toBeEnabled();
}

test('two-step verification: set up, sign in with a code, then a backup code', async ({ page }) => {
  const email = await signUp(page);

  await page.goto('/security');
  await page.getByRole('button', { name: 'Set up' }).click();
  await page.getByLabel('Your password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Continue' }).click();

  const qr = page.getByRole('img', { name: 'QR code for your authenticator app' });

  await expect(qr).toBeVisible();

  const secret = (await page.locator('code').innerText()).replace(/\s/g, '');

  // The key typed by hand is the same one the QR code carries.
  expect(secret).toBe(secretFrom(`otpauth://totp/x?secret=${secret}`));

  await page.getByRole('textbox').first().fill(totpCode(secret));
  await expect(page.getByText('Keep these somewhere safe')).toBeVisible();

  const backupCode = (await page.locator('ol li').first().innerText()).trim();

  await page.getByRole('button', { name: 'I’ve saved them' }).click();
  await expect(page.getByText('On', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/sign-in');

  // The password alone isn't enough.
  await signInWithPassword(page, email);
  await page.goto('/');
  await expect(page).toHaveURL('/sign-in');

  await signInWithPassword(page, email);
  await page
    .getByRole('textbox')
    .first()
    .fill(totpCode(secret, Date.now() + 10 * 60_000));
  await expect(page.getByText("That code isn't right.")).toBeVisible();

  await page.getByRole('textbox').first().fill(totpCode(secret));
  await expect(page).toHaveURL('/organizations/new');

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();

  await signInWithPassword(page, email);
  await page.getByRole('button', { name: 'Lost your phone? Use a backup code' }).click();
  await page.getByLabel('Backup code').fill(backupCode);
  await page.getByRole('button', { name: 'Use backup code' }).click();
  await expect(page).toHaveURL('/organizations/new');
});

test('sign-in explains why Google or Apple sent someone back', async ({ page }) => {
  await page.goto('/sign-in?error=account_not_linked');

  await expect(page.getByText('An account with this email already uses a password.')).toBeVisible();
});
