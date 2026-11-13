import { expect, MAILPIT_API, STORAGE_STATE, STOREFRONT, test, type Page } from './support';

const SHOTS = 'test-results/screenshots';

type Mail = { Subject: string };

async function subjectsTo(page: Page, email: string): Promise<string[]> {
  const response = await page.request.get(
    `${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${email}"`)}`,
  );

  return ((await response.json()) as { messages: Mail[] }).messages.map(({ Subject }) => Subject);
}

/** From the storefront's footer, in Nepali, as a buyer in Nepal would. Returns the reference. */
async function complain(page: Page, email: string): Promise<string> {
  await page.goto(`${STOREFRONT}/ne/complaints`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // Nothing typed: the form says what to fix, in Nepali.
  await page.getByRole('button', { name: 'उजुरी पठाउनुहोस्' }).click();
  await expect(page.getByText('के भयो भन्नुहोस्')).toBeVisible();

  await page.getByRole('button', { name: /केका बारेमा/ }).click();
  await page.getByRole('option', { name: 'फिर्ता', exact: true }).click();
  await page.getByLabel('के भयो', { exact: true }).fill('एउटै टिकटको दुई पटक पैसा काटियो।');
  await page.getByLabel('तपाईंको नाम').fill('Sita Gurung');
  await page.getByLabel('इमेल').fill(email);
  await page.screenshot({ fullPage: true, path: `${SHOTS}/b6-complaint-form-ne.png` });
  await page.getByRole('button', { name: 'उजुरी पठाउनुहोस्' }).click();

  const sent = page.getByRole('status').filter({ hasText: /CMP-/ });

  await expect(sent).toBeVisible();

  return /CMP-[A-Z2-9]{6}/.exec((await sent.textContent()) ?? '')?.[0] ?? '';
}

test.describe('the complaints desk', () => {
  test.use({ storageState: STORAGE_STATE });

  test('a buyer complains, and staff take it, answer in Nepali and resolve it', async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000);

    const email = `e2e-complaint-${String(Date.now())}@example.com`;
    const buyer = await browser.newContext();
    const reference = await complain(await buyer.newPage(), email);

    expect(reference).toMatch(/^CMP-/);
    await expect(async () => {
      expect((await subjectsTo(page, email)).join()).toContain(reference);
    }).toPass({ timeout: 20_000 });

    // The queue shows it open, due in 15 days, with nobody on it yet.
    await page.goto('/platform/complaints');

    const row = page.getByRole('row', { name: new RegExp(reference) });

    await expect(row).toContainText('Waiting for us');
    await expect(row).toContainText('Nobody yet');
    await page.screenshot({ fullPage: true, path: `${SHOTS}/b6-complaints-queue-desktop.png` });
    await row.getByRole('link', { name: reference }).click();

    const main = page.getByRole('main');

    await expect(main.getByRole('heading', { level: 1, name: reference })).toBeVisible();
    await expect(main).toContainText('Nepali');

    await main.getByRole('button', { name: 'Take it' }).click();
    await expect(main.getByRole('button', { name: 'Hand it back' })).toBeVisible();

    await main.getByLabel('Reply').fill('हामीले दोस्रो शुल्क फिर्ता गर्यौँ।');
    await main.getByRole('button', { name: 'Send reply' }).click();
    await expect(main.getByText('हामीले दोस्रो शुल्क फिर्ता गर्यौँ।')).toBeVisible();
    await expect(main).toContainText('Answered');
    await page.screenshot({ fullPage: true, path: `${SHOTS}/b6-complaint-desktop.png` });

    await expect(async () => {
      expect(await subjectsTo(page, email)).toHaveLength(2);
    }).toPass({ timeout: 20_000 });

    await main.getByRole('button', { name: 'Resolve' }).click();

    const dialog = page.getByRole('alertdialog', { name: `Resolve ${reference}?` });

    await dialog.getByLabel('Why?').fill('Refunded the second charge');
    await dialog.getByRole('button', { name: 'Resolve' }).click();
    await expect(main).toContainText('Resolved');
    await expect(main.getByLabel('Reply')).toBeHidden();

    await buyer.close();
  });

  test('the queue reads on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/platform/complaints?filter=resolved');
    await expect(page.getByRole('heading', { level: 1, name: 'Complaints' })).toBeVisible();
    await page.screenshot({ fullPage: true, path: `${SHOTS}/b6-complaints-queue-phone.png` });
  });
});
