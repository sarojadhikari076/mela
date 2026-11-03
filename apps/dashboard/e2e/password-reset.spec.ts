import { expect, test, type Page } from './support';

const MAILPIT = 'http://localhost:8025/api/v1';
const OLD_PASSWORD = 'e2e-only-test-password';
const NEW_PASSWORD = 'e2e-only-new-password';

/** Reads the real email, which also proves the outbox, the worker and delivery all ran. */
async function resetLink(page: Page, to: string): Promise<string> {
  let link = '';

  await expect(async () => {
    const search = await page.request.get(
      `${MAILPIT}/search?query=${encodeURIComponent(`to:"${to}" subject:"Reset your"`)}`,
    );
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    const [newest] = messages;

    if (!newest) {
      throw new Error('No email yet');
    }

    const message = await page.request.get(`${MAILPIT}/message/${newest.ID}`);
    const { HTML } = (await message.json()) as { HTML: string };

    link = /href="([^"]+\/reset-password#[^"]+)"/.exec(HTML)?.[1] ?? '';
    expect(link).not.toBe('');
  }).toPass({ timeout: 20_000 });

  return link;
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/sign-in');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('a forgotten password is reset from an emailed link, which works once', async ({ page }) => {
  // A new person, because resetting a shared account's password would change everyone's sign-in.
  const email = `e2e-reset-${String(Date.now())}@example.com`;

  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill('Reset Person');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password').fill(OLD_PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/organizations/new');
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();

  await page.goto('/sign-in');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page).toHaveURL('/forgot-password');
  await expect(page.getByRole('heading', { name: 'Forgot your password?' })).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText('Check your email')).toBeVisible();

  const link = await resetLink(page, email);

  await page.goto(link);
  // The token leaves the address bar as soon as the page has it.
  await expect(page).toHaveURL('/reset-password');
  await page.getByLabel('New password').fill(NEW_PASSWORD);
  await page.getByLabel('Type it again').fill(`${NEW_PASSWORD}!`);
  await page.getByRole('button', { name: 'Set new password' }).click();
  await expect(page.getByText("The passwords don't match")).toBeVisible();

  await page.getByLabel('Type it again').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Set new password' }).click();
  await expect(page).toHaveURL('/sign-in?reset=done');
  await expect(page.getByText('Your password was changed')).toBeVisible();

  await signIn(page, email, OLD_PASSWORD);
  await expect(page.getByText("That email or password isn't right.")).toBeVisible();

  await signIn(page, email, NEW_PASSWORD);
  await expect(page).toHaveURL('/organizations/new');

  // Used once, so the same link is refused.
  await page.goto(link);
  await page.getByLabel('New password').fill('e2e-only-third-password');
  await page.getByLabel('Type it again').fill('e2e-only-third-password');
  await page.getByRole('button', { name: 'Set new password' }).click();
  await expect(page.getByText('This link has expired or been used.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Send me a new link' })).toBeVisible();
});

test('asking for an address with no account says the same, and sends nothing', async ({ page }) => {
  const email = `nobody-${String(Date.now())}@example.com`;

  await page.goto('/forgot-password');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText('Check your email')).toBeVisible();

  // Long enough for the worker to have sent it, had there been anything to send.
  await page.waitForTimeout(3000);

  const search = await page.request.get(
    `${MAILPIT}/search?query=${encodeURIComponent(`to:"${email}"`)}`,
  );

  expect(((await search.json()) as { messages: unknown[] }).messages).toHaveLength(0);
});

test('a reset link with nothing after the # explains what to do', async ({ page }) => {
  await page.goto('/reset-password');

  await expect(page.getByText("This link isn't complete.")).toBeVisible();
});
