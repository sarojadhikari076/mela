import type { Page } from '@playwright/test';

import { addOne, confirmAge, expect, MAILPIT, STOREFRONT, test } from './support';

async function fillBuyer(page: Page, email: string) {
  await page.getByLabel('First name').fill('Ada');
  await page.getByLabel('Last name').fill('Byron');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Phone').fill('07700 900123');
}

test('the home page lists what is on sale, and what is on lists everything', async ({ page }) => {
  await page.goto(STOREFRONT);

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Coming up' })).toBeVisible();
  // The home page shows the soonest few; the listing behind "See all" has the rest.
  await page.goto(`${STOREFRONT}/events`);
  await page.getByRole('link', { name: /Riverside Festival 2027/ }).click();
  await expect(page).toHaveURL(/\/e\/riverside-festival-2027$/);
});

test('a buyer can choose light or dark, and the choice stays', async ({ page }) => {
  await page.goto(STOREFRONT);

  const root = page.locator('html');

  await expect(root).toHaveClass(/dark/);
  await expect(async () => {
    await page.getByRole('radio', { name: 'Light' }).click();
    await expect(root).not.toHaveClass(/dark/, { timeout: 1_000 });
  }).toPass();
  await page.reload();
  await expect(root).toHaveClass(/light/);
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
});

test('anyone can open a published event, with all-in prices', async ({ page }) => {
  await page.goto(`${STOREFRONT}/e/riverside-festival-2027`);

  // Its name, day and town, as a buyer searches for it.
  await expect(page).toHaveTitle('Riverside Festival 2027 · 2 Jul 2027 · Bristol · Mela');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Riverside Festival 2027' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'By Riverside Events' })).toBeVisible();

  const tickets = page.getByRole('region', { name: 'Tickets' });

  // All-in is said once over the list, and the panel's basket gives the from price (decision 791).
  await expect(tickets).toContainText('Prices include all fees.');
  await expect(tickets).not.toContainText('incl. fees');
  await expect(page.getByRole('region', { name: 'Your basket' })).toContainText('From £122.15');
  await expect(tickets.getByText('Weekend Pass', { exact: true })).toBeVisible();
  await expect(tickets.getByText('Sold out').first()).toBeVisible();
  await expect(tickets).not.toContainText('Coming soon');
  await expect(tickets).not.toContainText('1,240');
  await expect(page.getByRole('heading', { level: 2, name: 'Venue' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy address' })).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Organiser', exact: true }),
  ).toBeVisible();
});

/**
 * Decision 435's seeded Kathmandu organiser. Its prices and the basket's total are in rupees, the
 * way Nepal writes them, never the pounds every other seeded event is in.
 */
test('a rupee event is priced, and totalled, in rupees', async ({ page }) => {
  await page.goto(`${STOREFRONT}/e/dhun-nights-kathmandu-2027`);

  const tickets = page.getByRole('region', { name: 'Tickets' });

  // Rs 1,500 with Nepal's 5% fee passed on.
  await expect(tickets).toContainText(/Rs\s1,575(?!\.)/);
  await addOne(tickets, 'General entry');
  await addOne(tickets, 'General entry');
  const basket = page.getByRole('region', { name: 'Your basket' });

  await expect(basket).toContainText('2 tickets · all fees included');
  await expect(basket).toContainText(/Rs\s3,150(?!\.)/);
});

// Decision 440. The marker set before the switch is gone after it, so the page loaded afresh: a
// move within the app would rebuild the root layout in the browser, theme script and all, which
// React refuses to render there.
test('the language switch loads the same page afresh in the other language', async ({ page }) => {
  await page.goto(`${STOREFRONT}/e/dhun-nights-kathmandu-2027`);

  for (const [link, lang, tickets] of [
    ['नेपाली', 'ne-NP', 'टिकट'],
    ['English', 'en-GB', 'Tickets'],
  ] as const) {
    await page.evaluate(() => {
      Object.assign(window, { beforeSwitch: true });
    });
    await page.getByRole('link', { name: link }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.getByRole('region', { name: tickets })).toBeVisible();
    expect(await page.evaluate(() => 'beforeSwitch' in window)).toBe(false);
  }

  await expect(page).toHaveURL(/\/e\/dhun-nights-kathmandu-2027$/);
});

test('a share preview has a title and image', async ({ page }) => {
  await page.goto(`${STOREFRONT}/e/riverside-festival-2027`);

  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    'Riverside Festival 2027 · Mela',
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
});

test('a draft looks like a page that does not exist', async ({ page }) => {
  await page.goto(`${STOREFRONT}/e/community-picnic`);

  await expect(page.getByRole('heading', { name: "We can't find that page" })).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('a bar keeps the price and the way to tickets in reach', async ({ page }) => {
    await page.goto(`${STOREFRONT}/e/riverside-festival-2027`);

    const link = page.getByRole('link', { name: 'Get tickets' });

    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/#tickets$/);
    await expect(page.getByRole('heading', { name: 'Tickets', level: 2 })).toBeInViewport();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test('search engines can read the storefront, and not private pages', async ({ page, request }) => {
  expect((await request.get(`${STOREFRONT}/favicon.ico`)).ok()).toBe(true);

  const robots = await (await request.get(`${STOREFRONT}/robots.txt`)).text();

  expect(robots).toContain('Disallow: /orders/');

  const sitemap = await (await request.get(`${STOREFRONT}/sitemap.xml`)).text();

  expect(sitemap).toContain('/e/riverside-festival-2027');

  await page.goto(`${STOREFRONT}/e/riverside-festival-2027`);

  const data = await page.locator('#event-ld').textContent();

  // A festival is a schema.org Festival, a kind of Event (decision 530).
  expect(JSON.parse(data ?? '{}')).toMatchObject({
    '@type': 'Festival',
    name: 'Riverside Festival 2027',
    offers: { priceCurrency: 'GBP' },
  });

  // The publisher, on every page, so a crawler can tell every event comes from one seller.
  const site = await page.locator('#site-ld').textContent();

  expect(JSON.parse(site ?? '{}')).toMatchObject({
    '@graph': [
      { '@type': 'Organization', name: 'Mela' },
      { '@type': 'WebSite', name: 'Mela' },
    ],
  });
});

test.describe('checkout', () => {
  const start = async (page: Page) => {
    await page.goto(`${STOREFRONT}/e/riverside-festival-2027`);

    const tickets = page.getByRole('region', { name: 'Tickets' });

    await addOne(tickets, 'Weekend Pass');
    await addOne(tickets, 'Weekend Pass');
    await expect(tickets.getByText('2 tickets')).toBeVisible();
    await expect(tickets.getByText('£244.30')).toBeVisible();
    await tickets.getByRole('button', { name: 'Continue' }).click();
    await expect(page).toHaveURL(/\/checkout\//);
    await expect(page.getByRole('heading', { name: 'Your details' })).toBeVisible();
  };

  test('coming back to the tickets leaves the button ready', async ({ page }) => {
    await start(page);
    await page.goBack();

    const tickets = page.getByRole('region', { name: 'Tickets' });

    await expect(tickets.getByRole('button', { name: 'Continue' })).toBeEnabled();
    await tickets.getByRole('button', { name: 'Continue' }).click();
    await expect(page).toHaveURL(/\/checkout\//);
  });

  // Decision 782: the money path has its own chrome, with no way off it but help and the event.
  test('checkout carries no site navigation, only help and the documents', async ({ page }) => {
    await start(page);

    await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Start selling/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Help' })).toHaveAttribute(
      'href',
      /\/e\/riverside-festival-2027\/help$/,
    );

    const footer = page.getByRole('contentinfo');

    await expect(footer).toContainText('Sold by Riverside Events. Tickets issued by Mela.');
    await expect(footer.getByRole('link')).toHaveText(['Ticket terms', 'Privacy']);
  });

  test('a buyer holds tickets, and sees a server price and a timer', async ({ page }) => {
    await start(page);

    const summary = page.getByRole('region', { name: 'Order summary' });

    await expect(summary).toContainText('2 × Weekend Pass');
    await expect(summary).toContainText('£244.30');
    await expect(page.getByRole('timer')).toContainText(/Held 1[45]:/);
  });

  test('the form explains itself, and keeps the hold through a reload', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'Continue to payment' }).click();
    await expect(page.getByText('Enter your first name')).toBeVisible();

    await fillBuyer(page, 'not an email');
    await page.getByLabel('Phone').fill('call me');
    // An address is asked only of a buyer who wants one on their invoice (decisions 599, 861).
    await page.getByRole('button', { name: 'More options' }).click();
    await page.getByText('Add a billing address').click();
    await page.getByLabel('Address', { exact: true }).fill('1 Clifton Road');
    await page.getByLabel('Town or city').fill('Bristol');
    await page.getByLabel('Postcode').fill('12345');
    await page.getByRole('button', { name: 'Continue to payment' }).click();
    await expect(page.getByText('Enter an email address')).toBeVisible();
    await expect(page.getByText('Enter a phone number')).toBeVisible();
    await expect(page.getByText('Enter a postcode like BS1 5TR')).toBeVisible();

    await fillBuyer(page, 'ada@gmial.com');
    await page.getByLabel('Postcode').fill('BS1 5TR');
    await page.getByLabel('Phone').focus();
    await page.getByRole('button', { name: 'Did you mean ada@gmail.com?' }).click();
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue('ada@gmail.com');

    await page.getByRole('button', { name: 'Continue to payment' }).click();

    // Riverside's Stripe account is a stand-in, so payment stops here, with nobody charged.
    const failed = page.getByRole('alert').filter({ hasText: 'We couldn’t start the payment' });

    await expect(failed).toContainText('You haven’t been charged');
    // A second failure in a row says how long the hold lasts, and keeps it (decision 862).
    await failed.getByRole('button', { name: 'Try again' }).click();
    await expect(failed).toContainText(/Your tickets are held until \d{2}:\d{2}\./);
    await expect(page.getByRole('timer')).toContainText(/Held \d+:\d{2}/);

    await page.reload();
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue('ada@gmail.com');
    await expect(page.getByLabel('Postcode')).toHaveValue('BS1 5TR');
  });

  test('changing tickets gives the hold back', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'Change tickets' }).click();
    await expect(page).toHaveURL(/riverside-festival-2027$/);
  });

  test('a free ticket goes straight to an order', async ({ page }) => {
    await page.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

    const tickets = page.getByRole('region', { name: 'Tickets' });

    await addOne(tickets, 'Free Pre-show Talk');
    await tickets.getByRole('button', { name: 'Continue' }).click();
    await fillBuyer(page, 'ada@example.com');
    await confirmAge(page);
    await page.getByRole('button', { name: 'Get tickets' }).click();

    await expect(page.getByRole('heading', { name: "You're going!" })).toBeVisible();
    await expect(page.getByText(/ML-[A-Z2-9]{6}/)).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: "You're going!" })).toBeVisible();

    await page.getByRole('link', { name: 'View your tickets' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Moonlight Jazz Night' }),
    ).toBeVisible();
    await expect(page.getByRole('img', { name: 'QR code for Free Pre-show Talk' })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/Quote [A-Z2-9]{8}/)).toBeVisible();

    await page.goto(page.url().split('#')[0] ?? '');
    await expect(page.getByRole('heading', { name: "We can't open this order" })).toBeVisible();
  });

  test('a lost reply does not take a second hold', async ({ page }) => {
    await page.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

    const keys: string[] = [];
    // Held on an object, because a `let` only ever assigned inside the handler below reads to
    // TypeScript as permanently null.
    const first = { id: '' };

    // The first attempt reaches the server, which creates the checkout and takes the hold, and then
    // the reply is dropped, as a flaky mobile network does. The buyer presses Continue again. Both
    // attempts must carry one key, so the second returns the first checkout instead of holding
    // more of the same capacity.
    await page.route('**/v1/checkouts', async (route) => {
      keys.push((route.request().postDataJSON() as { clientKey: string }).clientKey);

      // The interceptor deciding which of the two calls it is looking at. The test itself runs
      // straight through either way.
      if (first.id !== '') {
        await route.continue();

        return;
      }

      const reply = await route.fetch();

      first.id = ((await reply.json()) as { id: string }).id;
      await route.abort('connectionfailed');
    });

    const tickets = page.getByRole('region', { name: 'Tickets' });

    await addOne(tickets, 'Free Pre-show Talk');
    await tickets.getByRole('button', { name: 'Continue' }).click();
    await expect(
      page.getByText("We couldn't reach the server. Try again in a moment."),
    ).toBeVisible({ timeout: 15_000 });

    await tickets.getByRole('button', { name: 'Continue' }).click();
    await expect(page).toHaveURL(new RegExp(`/checkout/${first.id}$`));
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });

  test('the confirmation email links to the tickets', async ({ page, request }) => {
    const email = `buyer-${String(Date.now())}@example.com`;

    await page.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

    const tickets = page.getByRole('region', { name: 'Tickets' });

    await addOne(tickets, 'Free Pre-show Talk');
    await tickets.getByRole('button', { name: 'Continue' }).click();
    await fillBuyer(page, email);
    await confirmAge(page);
    await page.getByRole('button', { name: 'Get tickets' }).click();
    await expect(page.getByRole('heading', { name: "You're going!" })).toBeVisible();

    const findLink = async () => {
      const search = await request.get(`${MAILPIT}/api/v1/search?query=to:${email}`);
      const { messages } = (await search.json()) as { messages: { ID: string }[] };
      const id = messages[0]?.ID;

      // Polling for an email that has not arrived yet, inside a helper `toPass` retries. The test
      // asserts unconditionally on what this returns.
      // eslint-disable-next-line playwright/no-conditional-in-test -- polling helper
      if (!id) {
        return '';
      }

      const message = await request.get(`${MAILPIT}/api/v1/message/${id}`);
      const { HTML, Inline, Attachments } = (await message.json()) as {
        HTML: string;
        Inline: { ContentType: string }[];
        Attachments: { FileName: string }[];
      };

      // The ticket's QR code travels inside the message, with a calendar file beside it.
      expect(Inline.map(({ ContentType }) => ContentType)).toContain('image/png');
      expect(Attachments.map(({ FileName }) => FileName)).toContain('event.ics');

      return /href="([^"]+\/orders\/[^"]+)"/.exec(HTML)?.[1] ?? '';
    };

    await expect.poll(findLink, { timeout: 20_000 }).toContain('/orders/');

    const link = await findLink();

    await page.goto(link);
    await expect(page.getByRole('img', { name: 'QR code for Free Pre-show Talk' })).toBeVisible({
      timeout: 15_000,
    });
  });

  test('a checkout opened somewhere else says so', async ({ page }) => {
    await page.goto(
      `${STOREFRONT}/e/riverside-festival-2027/checkout/01970000-0000-7000-8000-000000000001`,
    );

    await expect(
      page.getByRole('heading', { name: "This checkout can't be opened here" }),
    ).toBeVisible();
  });
});

test('addresses that cannot be right get a page that says so', async ({ page }) => {
  await page.goto(`${STOREFRONT}/nothing-here`);
  await expect(page.getByRole('heading', { name: "We can't find that page" })).toBeVisible();
  await expect(page.getByText('Error 404')).toBeVisible();

  await page.goto(`${STOREFRONT}/bad-request`);
  await expect(page.getByText('Error 400')).toBeVisible();
});
