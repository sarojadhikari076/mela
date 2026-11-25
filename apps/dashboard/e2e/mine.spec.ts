import { ADMIN, clearTexts, DASHBOARD, expect, readText, test, type Page } from './support';

/**
 * Phase A's A1 (ADR 0014, decision 1123): anyone signs up on the dashboard by a code to their
 * mobile, as a family does, and lands in Mine, their own workspace; a team's account trying a
 * code is sent to its password and two-step. Screenshots of each new screen for the owner.
 */
const SHOTS = 'test-results/screenshots';
const PHONE = { width: 375, height: 812 };

/** A Nepal Telecom mobile no other spec uses: 986 and seven digits from the clock. */
const newMobile = () => `986${String(Date.now()).slice(-7)}`;

test.use({ storageState: { cookies: [], origins: [] } });

/** Types the six digits into the code's boxes, which send themselves on the last one. */
async function typeCode(page: Page, code: string) {
  await page
    .getByRole('textbox', { name: /6-digit code|६ अङ्कको कोड/ })
    .first()
    .click();
  await page.keyboard.type(code);
}

test('a family signs up by a texted code on a phone, names itself, and lands in Mine', async ({
  browser,
}) => {
  test.setTimeout(120_000);

  const page = await (await browser.newContext({ viewport: PHONE })).newPage();
  const mobile = newMobile();
  const inbox = `977${mobile}@sms.localhost`;

  await page.goto(`${DASHBOARD}/sign-up`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Create your account');
  await expect(page.getByRole('button', { name: 'Nepal +977' })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a1-sign-up-code-phone.png` });

  await clearTexts(page, inbox);
  await page.getByLabel('Mobile number').fill(mobile);
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await expect(page.getByText(`We texted a 6-digit code to ${mobile}`)).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a1-sign-up-code-sent-phone.png` });
  await typeCode(page, await readText(page, inbox, /^(\d{6}) /));

  await page.waitForURL(`${DASHBOARD}/mine`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome to Mela');
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a1-mine-new-phone.png`, fullPage: true });

  await page.getByLabel('Your name').fill('Sita Shrestha');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome, Sita Shrestha');
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeHidden();
  await expect(page.getByRole('link', { name: 'Plan a function' })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a1-mine-phone.png`, fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Home' })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a1-mine-desktop.png` });

  // What a mobile's account sees of itself: its mobile, never the stand-in address.
  await page.goto(`${DASHBOARD}/account`);
  await expect(page.getByText(`+977${mobile}`)).toBeVisible();
  await expect(page.getByText('phone.invalid')).toBeHidden();
  await page.screenshot({ path: `${SHOTS}/a1-account-desktop.png`, fullPage: true });
  await page.goto(`${DASHBOARD}/account/security`);
  await expect(page.getByText(`You sign in with a code texted to +977${mobile}`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Email me a link' })).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Connected accounts' })).toBeHidden();
  await page.screenshot({ path: `${SHOTS}/a1-account-security-desktop.png`, fullPage: true });

  // Back in by the same number: the same account, still in Mine.
  await page.goto(`${DASHBOARD}/`);
  await page.waitForURL(`${DASHBOARD}/mine`);

  // And it can go, confirmed by typing its mobile back.
  await page.goto(`${DASHBOARD}/account`);
  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByLabel('Type your mobile number to confirm').fill(mobile);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete account' }).click();
  await page.waitForURL(`${DASHBOARD}/sign-in`);
});

test('a family reaching sign-up chooses Nepali before it has an account', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: PHONE })).newPage();

  await page.goto(`${DASHBOARD}/sign-up`);
  await page.getByRole('radio', { name: 'नेपाली' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('आफ्नो खाता बनाउनुहोस्');
  await expect(page.getByRole('button', { name: 'मलाई कोड पठाउनुहोस्' })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a1-sign-up-ne-phone.png`, fullPage: true });
});

test('a team’s account is sent to its password, not let in by a code', async ({ page }) => {
  test.setTimeout(90_000);

  await page.goto(`${DASHBOARD}/sign-in`);
  await page.getByRole('button', { name: 'Use a code instead' }).click();
  await page.getByRole('radio', { name: 'Email' }).click();
  await clearTexts(page, ADMIN.email);
  await page.getByLabel('Email', { exact: true }).fill(ADMIN.email);
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await typeCode(page, await readText(page, ADMIN.email, /\b(\d{6})\b/));

  await expect(
    page.getByText('This account signs in with its password and two-step'),
  ).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();
  await expect(page).toHaveURL(`${DASHBOARD}/sign-in`);
});
