import { emailedCode } from './sign-up';
import { expect, test, ADMIN, PASSWORD, signIn } from './support';

test('a signed-out visitor is sent to sign-in', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL('/sign-in');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});

test('sign-up explains what to fix in each field', async ({ page }) => {
  await page.goto('/sign-up');
  await page.getByRole('button', { name: 'Use a password instead' }).click();
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByText('Enter your name')).toBeVisible();
  await expect(page.getByText('Enter a valid email address')).toBeVisible();
  await expect(page.getByText('Use at least 12 characters')).toBeVisible();
});

// Decision 761: no session until the emailed code is in, on the same screen.
test('a new account confirms its email by code before it can sign in', async ({ page }) => {
  const email = `e2e-confirm-${String(Date.now())}@example.com`;

  await page.goto('/sign-up');
  await expect(page.getByRole('link', { name: 'terms', exact: true })).toHaveAttribute(
    'href',
    /\/terms$/,
  );
  await page.getByRole('button', { name: 'Use a password instead' }).click();
  await page.getByLabel('Your name').fill('Priya Sharma');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await expect(page.getByText(`We sent a 6-digit code to ${email}.`)).toBeVisible();
  await expect(page.getByRole('button', { name: /Resend in/ })).toBeDisabled();

  const code = await emailedCode(page, email);

  await page
    .getByRole('textbox')
    .first()
    .fill(code === '000000' ? '111111' : '000000');
  await expect(page.getByText("That code isn't right.")).toBeVisible();

  // Leaving now and signing in comes back to the code, with a fresh one sent.
  await page.goto('/sign-in');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await expect(async () => {
    expect(await emailedCode(page, email)).not.toBe(code);
  }).toPass();
  await page
    .getByRole('textbox')
    .first()
    .fill(await emailedCode(page, email));
  await expect(page).toHaveURL('/mine');
});

test('a wrong password shows a clear message', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByLabel('Email', { exact: true }).fill(ADMIN.email);
  await page.getByLabel('Password').fill('not-the-right-password');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByText("That email or password isn't right.")).toBeVisible();
  await expect(page).toHaveURL('/sign-in');
});

test('a dropped connection shows a message instead of stalling', async ({ page }) => {
  await page.route('**/v1/auth/**', (route) => route.abort());
  await page.goto('/sign-in');
  await page.getByLabel('Email', { exact: true }).fill(ADMIN.email);
  await page.getByLabel('Password').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByText("We couldn't reach the server.")).toBeVisible();
});

test('an organiser can sign in and sign out', async ({ page }) => {
  await signIn(page, ADMIN);

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/sign-in');

  await page.goto('/');
  await expect(page).toHaveURL('/sign-in');
});

test('sign-in can never put a password in the address', async ({ page }) => {
  await page.goto('/sign-in');

  await expect(page.locator('form')).toHaveAttribute('method', 'post');
});
