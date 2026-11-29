import { secretFrom, totpCode } from '../../api/test/support/totp';

import { signUpAndConfirm } from './sign-up';
import { expect, signInByEmail, test, type Page } from './support';

/**
 * Two-step verification (ADR 0015): an authenticator app, set up without a password, and asked of
 * a session that a code signed in, once, before protected work. The e2e stack runs with
 * `TWO_FACTOR_REQUIRED=off`, so nothing here is refused for want of it: the refusal is the API's
 * (`apps/api/test`), and the browser's answer to one is played here by a stubbed 403.
 */

/** A new person, because turning 2FA on for a shared account would change everyone's sign-in. */
async function signUp(page: Page): Promise<string> {
  const email = `e2e-2fa-${String(Date.now())}@example.com`;

  await signUpAndConfirm(page, { name: 'Two Step', email });

  return email;
}

type SetUp = { secret: string; backupCode: string };

/** Sets the authenticator app up on Security, with the app's first code, and saves its codes. */
async function setUp(page: Page): Promise<SetUp> {
  await page.goto('/account/security');
  await expect(page.getByLabel(/password/i)).toHaveCount(0);
  await page.getByRole('button', { name: 'Set up' }).click();

  const qr = page.getByRole('img', { name: 'QR code for your authenticator app' });

  await expect(qr).toBeVisible();

  const secret = (await page.locator('code').innerText()).replaceAll(/\s/g, '');

  // The key typed by hand is the same one the QR code carries.
  expect(secret).toBe(secretFrom(`otpauth://totp/x?secret=${secret}`));

  await page.getByRole('textbox', { name: 'Code from your authenticator app' }).first().click();
  await page.keyboard.type(totpCode(secret));
  await expect(page.getByText('Keep these somewhere safe')).toBeVisible();

  const backupCode = (await page.locator('ol li').first().innerText()).trim();

  await page.getByRole('button', { name: 'I’ve saved them' }).click();
  await expect(page.getByText('On', { exact: true })).toBeVisible();

  return { secret, backupCode };
}

test('two-step verification is set up with no password, and turned off again', async ({ page }) => {
  await signUp(page);
  await setUp(page);

  // Codes for a lost phone are made again, shown once.
  await page.getByRole('button', { name: 'New backup codes' }).click();
  await expect(page.getByText('Keep these somewhere safe')).toBeVisible();
  await page.getByRole('button', { name: 'I’ve saved them' }).click();

  await page.getByRole('button', { name: 'Turn off' }).click();
  await page
    .getByRole('alertdialog', { name: 'Turn off two-step verification?' })
    .getByRole('button', { name: 'Turn off' })
    .click();
  await expect(page.getByText('Two-step verification is off')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Set up' })).toBeVisible();
});

test('a session a code signed in passes two-step once, with the app or a backup code', async ({
  page,
  browser,
}) => {
  const email = await signUp(page);
  const { secret, backupCode } = await setUp(page);

  // A new sign-in by a code is a new session, which has not passed it. The e2e API doesn't enforce
  // it, so the refusal it would give protected work is stubbed on the way to a name change.
  const other = await (await browser.newContext()).newPage();

  await other.goto('/sign-in');
  await signInByEmail(other, email);
  await expect(other).toHaveURL('/welcome');
  await other.goto('/account');
  await other.route('**/v1/me', (route) =>
    route.request().method() === 'PATCH'
      ? route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'TWO_STEP_NEEDED', message: 'Two-step needed' }),
        })
      : route.fallback(),
  );

  const name = other.getByLabel('Your name');

  await name.fill('Changed Name');
  await other
    .getByRole('region', { name: 'Unsaved changes' })
    .getByRole('button', { name: 'Save' })
    .click();

  // The sheet opens over the page that was refused, asking for the app's code.
  const sheet = other.getByRole('dialog', { name: 'Confirm it’s you' });

  await expect(sheet).toBeVisible();
  await sheet.getByRole('textbox', { name: 'Code from your authenticator app' }).first().click();
  await other.keyboard.type(totpCode(secret, Date.now() + 10 * 60_000));
  await expect(sheet.getByText("That code isn't right")).toBeVisible();

  await sheet.getByRole('textbox', { name: 'Code from your authenticator app' }).first().click();
  await other.keyboard.type(totpCode(secret));
  await expect(other.getByText('Confirmed. Carry on where you were.')).toBeVisible();

  // The same refusal again, answered with a backup code this time, which works once.
  await other
    .getByRole('region', { name: 'Unsaved changes' })
    .getByRole('button', { name: 'Save' })
    .click();
  await other.getByRole('button', { name: 'Lost your phone? Use a backup code' }).click();
  await other.getByLabel('Backup code').fill(backupCode);
  await other.getByRole('button', { name: 'Use backup code' }).click();
  await expect(other.getByText('Confirmed. Carry on where you were.')).toBeVisible();
});

test('a person with no authenticator app is asked to set one up, with no password', async ({
  page,
}) => {
  await signUp(page);
  await page.goto('/account');
  await page.route('**/v1/me', (route) =>
    route.request().method() === 'PATCH'
      ? route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'TWO_FACTOR_REQUIRED', message: 'Two-step needed' }),
        })
      : route.fallback(),
  );
  await page.getByLabel('Your name').fill('Changed Name');
  await page
    .getByRole('region', { name: 'Unsaved changes' })
    .getByRole('button', { name: 'Save' })
    .click();

  const sheet = page.getByRole('dialog', { name: 'Set up two-step verification' });

  await expect(sheet).toBeVisible();
  await expect(sheet.getByLabel(/password/i)).toHaveCount(0);
  await expect(sheet.getByRole('button', { name: 'Set up' })).toBeVisible();
});
