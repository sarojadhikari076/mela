import { expect, test } from './support';

const STOREFRONT = 'http://localhost:3000';

test.describe('marketing pages', () => {
  test('organisers reach the pages from the header, and sign-up from each', async ({ page }) => {
    await page.goto(STOREFRONT);
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'For organisers' })
      .click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Sell out. Keep every fan.' }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Start selling, free' }).first()).toHaveAttribute(
      'href',
      /\/sign-up$/,
    );

    await page.getByRole('link', { name: 'How the door app works' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: "The door doesn't need signal" }),
    ).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Pricing' })
      .click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'One fee. Shown up front.' }),
    ).toBeVisible();
  });

  test('the calculator charges what checkout charges', async ({ page }) => {
    await page.goto(`${STOREFRONT}/pricing`);

    const result = page.locator('output');

    await expect(result).toContainText('£20.65');
    await expect(result).toContainText('3.25%');

    await page.getByRole('radio', { name: 'Taken from price' }).click();
    await expect(result).toContainText('£19.35');

    await page.getByLabel('Ticket price').fill('400');
    await expect(result).toContainText('£395.00');

    await page.getByLabel('Ticket price').fill('abc');
    await expect(page.getByText('Enter a price up to £10,000, like 24.50')).toBeVisible();
  });

  test('questions open without JavaScript, and are published for search engines', async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    await page.goto(`${STOREFRONT}/pricing`);
    await page.getByText('Is there a monthly fee or a contract?').click();
    await expect(page.getByText('You pay our fee on paid tickets as they sell')).toBeVisible();

    const data = await page.locator('script[type="application/ld+json"]').first().textContent();

    expect(JSON.parse(data ?? '{}')).toMatchObject({ '@type': 'FAQPage' });
    await context.close();
  });
});
