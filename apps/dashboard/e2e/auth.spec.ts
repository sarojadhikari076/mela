import {
  clearTexts,
  DASHBOARD,
  emailedCode,
  expect,
  signInByEmail,
  test,
  ADMIN,
  signIn,
  withLock,
} from './support';

test('a signed-out visitor is sent to sign-in', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL('/sign-in');
  await expect(page.getByRole('heading', { name: 'Sign in to Mela' })).toBeVisible();
});

// ADR 0015: a code is the way in, so there is nothing to type that is secret and nowhere to put it.
test('there is no password to type, to forget or to reset', async ({ page }) => {
  for (const address of ['/sign-in', '/sign-up']) {
    await page.goto(address);
    await expect(page.getByLabel('Password')).toHaveCount(0);
    await expect(page.getByText(/password/i)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Send me a code' })).toBeVisible();
  }

  for (const gone of ['/forgot-password', '/reset-password']) {
    const response = await page.goto(gone);

    expect(response?.status()).toBe(404);
  }
});

test('the code form says what to fix, and what went wrong', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await expect(page.getByText('Enter an email address like you@example.com')).toBeVisible();

  await page.getByRole('radio', { name: 'Mobile' }).click();
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await expect(page.getByText('Enter a mobile number, like 98XXXXXXXX')).toBeVisible();
});

// Decision 761's confirmation is now the sign-in itself: no session until the code is in.
test('a new address makes an account by its code, which asks for a name once', async ({ page }) => {
  const email = `e2e-confirm-${String(Date.now())}@example.com`;

  await page.goto('/sign-up');
  await expect(page.getByRole('link', { name: 'terms', exact: true })).toHaveAttribute(
    'href',
    /\/terms$/,
  );
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await expect(page.getByRole('heading', { name: 'Enter your code' })).toBeVisible();
  await expect(page.getByText(`We emailed a 6-digit code to ${email}.`)).toBeVisible();
  await expect(page.getByRole('button', { name: /Send a new code in/ })).toBeDisabled();

  // A wrong code is refused, and the right one still works after it.
  const code = await emailedCode(page, email);

  await page.getByRole('textbox', { name: '6-digit code' }).first().click();
  await page.keyboard.type(code === '000000' ? '111111' : '000000');
  await expect(page.getByText("That code isn't right")).toBeVisible();

  await page.getByRole('textbox', { name: '6-digit code' }).first().click();
  await page.keyboard.type(code);
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Priya Sharma');
  await page.getByRole('button', { name: 'Continue' }).click();

  // No organisation yet, so Welcome is where they land.
  await expect(page).toHaveURL('/welcome');
});

test('the emailed button signs in at once, and only once', async ({ page, browser }) => {
  // Locked by address, as every sign-in as a seeded person is: a new code replaces the last.
  await withLock(ADMIN.email, async () => {
    await clearTexts(page, ADMIN.email);
    await page.goto('/sign-in');
    await page.getByRole('textbox', { name: 'Email' }).fill(ADMIN.email);
    await page.getByRole('button', { name: 'Send me a code' }).click();

    const code = await emailedCode(page, ADMIN.email);

    // What the button in the email opens, in a page of its own as a mail app does: the address and
    // code after the `#`.
    const link = `${DASHBOARD}/sign-in#email=${encodeURIComponent(ADMIN.email)}&code=${code}`;
    const opened = await page.context().newPage();

    await opened.goto(link);
    await expect(opened).toHaveURL('/');

    // The code was spent, so the same link again, from another browser, says so and offers a new
    // one.
    const again = await (await browser.newContext()).newPage();

    await again.goto(link);
    await expect(again.getByText('That link has expired or been used')).toBeVisible();
    await expect(again.getByRole('button', { name: 'Send me a code' })).toBeVisible();
  });
});

test('a dropped connection shows a message instead of stalling', async ({ page }) => {
  await page.route('**/v1/auth/**', (route) => route.abort());
  await page.goto('/sign-in');
  await page.getByRole('textbox', { name: 'Email' }).fill(ADMIN.email);
  await page.getByRole('button', { name: 'Send me a code' }).click();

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

test('someone signed out and back in by a code lands on the page they asked for', async ({
  page,
}) => {
  await page.goto('/events');
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fevents/);
  await signInByEmail(page, ADMIN.email);
  await expect(page).toHaveURL('/events');
});

test('sign-in can never put a code or an address in the address', async ({ page }) => {
  await page.goto('/sign-in');

  await expect(page.locator('form')).toHaveAttribute('method', 'post');
});

test('sign-in explains why Google or Apple sent someone back', async ({ page }) => {
  await page.goto('/sign-in?error=account_not_linked');

  await expect(
    page.getByText('An account with this email already exists. Sign in to it with a code'),
  ).toBeVisible();
});
