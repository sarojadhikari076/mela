import { signInToMe, storefrontUrl } from './me-support';
import { clearTexts, emailedCode, expect, STOREFRONT, test, withLock } from './support';

/**
 * The storefront's signed-in area (ADR 0015): signed out, `/me` asks for the one way in every app
 * has and brings the person back; a family signs up there by a texted code on a phone and says its
 * name once; the old addresses families were sent still arrive.
 */
const SHOTS = 'test-results/screenshots';
const PHONE = { width: 375, height: 812 };

/** A Nepal Telecom mobile no other spec uses: 986 and seven digits from the clock. */
const newMobile = () => `986${String(Date.now()).slice(-7)}`;

test.use({ storageState: { cookies: [], origins: [] } });

test('signed out, /me sends the person to sign in, and sign-in has no password', async ({
  page,
}) => {
  await page.goto(`${STOREFRONT}/me/functions`);
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fme%2Ffunctions/);
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in to Mela' })).toBeVisible();
  await expect(page.getByLabel(/password/i)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Email me a code' })).toBeVisible();
});

test('a family signs up by a texted code on a phone, names itself, and lands on Home', async ({
  browser,
}) => {
  test.setTimeout(120_000);

  const page = await (await browser.newContext({ viewport: PHONE })).newPage();
  const mobile = newMobile();

  await signInToMe(page, { mobile }, { language: 'ne' });
  await page.waitForURL(storefrontUrl('/me', 'ne'));
  await page.screenshot({ path: `${SHOTS}/me-home-new-ne-phone.png`, fullPage: true });

  // An account a code has just made has no name, which Home asks once.
  await expect(page.getByRole('heading', { name: 'तपाईंलाई के भनेर बोलाऊँ?' })).toBeVisible();
  await page.getByRole('textbox', { name: /^तपाईंको नाम/ }).fill('सीता श्रेष्ठ');
  // The form is the route's own client component, so a press before it has hydrated is lost.
  await expect(async () => {
    await page.getByRole('button', { name: 'सुरक्षित गर्नुहोस्' }).click({ timeout: 2_000 });
    await expect(page.getByRole('heading', { name: 'तपाईंलाई के भनेर बोलाऊँ?' })).toBeHidden({
      timeout: 3_000,
    });
  }).toPass();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('नमस्ते');
  await page.screenshot({ path: `${SHOTS}/me-home-ne-phone.png`, fullPage: true });

  // What a mobile's account sees of itself: its mobile, never the stand-in address.
  await page.goto(storefrontUrl('/me/account', 'ne'));
  await expect(page.getByText(`+977${mobile}`).first()).toBeVisible();
  await expect(page.getByText('phone.invalid')).toBeHidden();
});

test('a family’s old function addresses still arrive, in the same language', async ({ page }) => {
  await page.goto(`${STOREFRONT}/functions`);
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fme%2Ffunctions/);
  await page.goto(`${STOREFRONT}/ne/f`);
  await expect(page).toHaveURL(/\/ne\/sign-in\?next=%2Fme%2Ffunctions/);
});

test('the emailed code’s button signs in on the storefront at once', async ({ page }) => {
  const email = 'door@mela.com';

  await withLock(email, async () => {
    await clearTexts(page, email);
    await page.goto(`${STOREFRONT}/sign-in`);
    await page.getByLabel('Email address').fill(email);
    await page.getByRole('button', { name: 'Email me a code' }).click();

    // What the email's button opens: the address and the code after the `#`.
    const code = await emailedCode(page, email);

    // In a page of its own, as a mail app opens it: a new fragment alone wouldn't reload this one.
    const opened = await page.context().newPage();

    await opened.goto(`${STOREFRONT}/sign-in#email=${encodeURIComponent(email)}&code=${code}`);
    await expect(opened).toHaveURL(`${STOREFRONT}/me`);
  });
});
