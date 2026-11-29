import { expect, STOREFRONT, test } from './support';

test.describe('marketing pages', () => {
  test('organisers reach every page from the header menu, and sign-up from each', async ({
    page,
  }) => {
    await page.goto(STOREFRONT);

    const nav = page.getByRole('navigation', { name: 'Main' });
    const menu = page.getByRole('navigation', { name: 'Pages for organisers' });

    await nav.getByRole('button', { name: 'For organisers' }).click();
    await menu.getByRole('link', { name: /Overview/ }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Sell out. Keep every fan.' }),
    ).toBeVisible();
    // Following a link closes the browser's popover, though the page never reloads.
    await expect(menu).toBeHidden();
    await expect(page.getByRole('link', { name: 'Start selling, free' }).first()).toHaveAttribute(
      'href',
      /\/sign-up$/,
    );

    await nav.getByRole('button', { name: 'For organisers' }).click();
    await menu.getByRole('link', { name: /Payments and payouts/ }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Every card. Six currencies. One checkout.' }),
    ).toBeVisible();

    await nav.getByRole('button', { name: 'For organisers' }).click();
    await menu.getByRole('link', { name: /Box office/ }).click();
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Sell at the gate, the counter and through agents',
      }),
    ).toBeVisible();

    await page.goto(`${STOREFRONT}/organisers`);
    await page.getByRole('link', { name: 'How the door app works' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: "The door doesn't need signal" }),
    ).toBeVisible();

    await nav.getByRole('link', { name: 'Pricing' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'One fee. Shown up front.' }),
    ).toBeVisible();

    await nav.getByRole('button', { name: 'For organisers' }).click();
    await menu.getByRole('link', { name: /Party palaces and halls/ }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Bookings, quotes and receipts, on one phone.' }),
    ).toBeVisible();
  });

  // Decision 785: written in Nepali first, and every action a conversation, never a sign-up.
  test('palaces read in Nepali, with no price and no way to sign up', async ({ page }) => {
    await page.goto(`${STOREFRONT}/ne/palaces`);

    await expect(
      page.getByRole('heading', { level: 1, name: 'बुकिङ, कोटेसन र रसिद — एउटै फोनमा।' }),
    ).toBeVisible();
    await expect(page.getByText('पहिलो २० भेन्युका लागि संस्थापक योजना')).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: /बेच्न सुरु/ })).toHaveCount(0);
    await expect(
      page.getByRole('main').getByRole('link', { name: 'इमेल गर्नुहोस्' }).first(),
    ).toHaveAttribute('href', /^mailto:/);
  });

  test('organiser pages claim only what production takes', async ({ page }) => {
    await page.goto(`${STOREFRONT}/organisers`);

    const hero = page.getByRole('main').locator('section').first();

    await expect(hero).toContainText('Apple Pay');
    await expect(hero).not.toContainText('Khalti');
    await expect(page.getByRole('heading', { name: 'Khalti and eSewa' })).toBeVisible();
  });

  test('on a phone, the menu holds the organiser pages and the way to sign up', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(STOREFRONT);
    await page.getByRole('button', { name: 'Open the menu' }).click();

    const sheet = page.getByRole('dialog', { name: 'Menu' });

    await expect(sheet.getByRole('link', { name: 'Start selling' })).toHaveAttribute(
      'href',
      /\/sign-up$/,
    );
    await sheet.getByRole('link', { name: 'Box office' }).click();
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Sell at the gate, the counter and through agents',
      }),
    ).toBeVisible();
    // The page fits the phone: nothing pushes it sideways.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  });
});

test.describe('the pricing page', () => {
  test('the calculator charges what checkout charges, in pounds', async ({ page }) => {
    // Named in the address, so the test doesn't depend on the machine's timezone.
    await page.goto(`${STOREFRONT}/pricing#gb`);
    await expect(page.getByRole('tab', { name: 'UK' })).toHaveAttribute('aria-selected', 'true');

    const result = page.locator('output');

    await expect(result).toContainText('£20.65');
    await expect(result).toContainText('3.25%');

    await page.getByRole('radio', { name: 'Taken from price' }).click();
    await expect(result).toContainText('£19.35');

    await page.getByLabel('Ticket price').fill('400');
    await expect(result).toContainText('£395.00');

    await page.getByLabel('Ticket price').fill('abc');
    await expect(page.getByText('Enter a price up to £10,000.00, like 20.00')).toBeVisible();
  });

  test('in rupees, the fee is one share, wallet included, and stops at its cap', async ({
    page,
  }) => {
    await page.goto(`${STOREFRONT}/pricing`);
    // The first press on a fresh page can land before the tabs hydrate, and be lost.
    await expect(async () => {
      await page.getByRole('tab', { name: 'Nepal' }).click();
      await expect(page).toHaveURL(/#np$/, { timeout: 1_000 });
    }).toPass();

    const result = page.locator('output');

    await expect(result).toContainText('Rs 1,575');
    await expect(result).toContainText('5%');
    await expect(result).toContainText('Khalti’s and eSewa’s processing is inside our fee');

    await page.getByLabel('Ticket price').fill('Rs 25,000');
    await expect(result).toContainText('Rs 26,000');
  });

  test('questions open without JavaScript, and are published for search engines', async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    await page.goto(`${STOREFRONT}/pricing`);
    await page.getByText('Is there a monthly fee or a contract?').click();
    await expect(page.getByText('You pay our fee on paid tickets as they sell')).toBeVisible();

    const data = await page.locator('#faq-ld').textContent();

    expect(JSON.parse(data ?? '{}')).toMatchObject({ '@type': 'FAQPage' });
    await context.close();
  });
});

const SHARED_PAGES = [
  '/organisers',
  '/organisers/payments',
  '/organisers/box-office',
  '/organisers/check-in',
  '/pricing',
  '/palaces',
];

/** The picture a link preview takes from a page's head, by its `property` or `name`. */
function sharedImage(html: string, key: 'og:image' | 'twitter:image') {
  const address = new RegExp(`<meta (?:property|name)="${key}" content="([^"]+)"`).exec(html)?.[1];

  expect(address, key).toBeDefined();

  return address ?? '';
}

test.describe('share cards', () => {
  test('each organiser page shares a card of its own, in each language, in one request', async ({
    request,
  }) => {
    const cards = new Set<string>();

    for (const language of ['', '/ne']) {
      for (const path of SHARED_PAGES) {
        const html = await (await request.get(`${STOREFRONT}${language}${path}`)).text();

        for (const key of ['og:image', 'twitter:image'] as const) {
          // No redirect: a preview fetches its picture once, with little time to spare.
          const card = await request.get(sharedImage(html, key), { maxRedirects: 0 });
          const png = await card.body();

          expect(card.status(), `${language}${path} ${key}`).toBe(200);
          expect(card.headers()['content-type']).toBe('image/png');
          // A PNG's width and height sit in its header, at bytes 16 and 20.
          expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
          cards.add(png.toString('base64'));
        }
      }
    }

    // Ten cards, not one: each page and language has its own, and X's is the same picture.
    expect(cards.size).toBe(SHARED_PAGES.length * 2);
  });
});
