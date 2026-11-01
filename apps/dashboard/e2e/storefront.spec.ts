import type { Page } from '@playwright/test';

import { expect, test } from './support';

const STOREFRONT = 'http://localhost:3000';
const MAILPIT = 'http://localhost:8025';

test('anyone can open a published event, with all-in prices', async ({ page }) => {
  await page.goto(`${STOREFRONT}/e/riverside-festival-2027`);

  await expect(page).toHaveTitle('Riverside Festival 2027 · TicketPulse');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Riverside Festival 2027' }),
  ).toBeVisible();
  await expect(page.getByText('By Riverside Events')).toBeVisible();
  await expect(page.getByText('From £122.15, all fees included')).toBeVisible();

  const tickets = page.getByRole('region', { name: 'Tickets' });

  await expect(tickets.getByText('Weekend Pass', { exact: true })).toBeVisible();
  await expect(tickets.getByText('Sold out').first()).toBeVisible();
  await expect(tickets).not.toContainText('1,240');
});

test('a share preview has a title and image', async ({ page }) => {
  await page.goto(`${STOREFRONT}/e/riverside-festival-2027`);

  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    'Riverside Festival 2027 · TicketPulse',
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

test.describe('checkout', () => {
  const start = async (page: Page) => {
    await page.goto(`${STOREFRONT}/e/riverside-festival-2027`);

    const tickets = page.getByRole('region', { name: 'Tickets' });

    await tickets.getByRole('button', { name: 'One more Weekend Pass', exact: true }).click();
    await tickets.getByRole('button', { name: 'One more Weekend Pass', exact: true }).click();
    await tickets.getByRole('button', { name: 'Continue with 2 tickets' }).click();
    await expect(page).toHaveURL(/\/checkout\//);
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  };

  test('a buyer holds tickets, and sees a server price and a timer', async ({ page }) => {
    await start(page);

    const summary = page.getByRole('region', { name: 'Order summary' });

    await expect(summary).toContainText('2 × Weekend Pass');
    await expect(summary).toContainText('£244.30');
    await expect(page.getByRole('timer')).toContainText(/Tickets held for 1[45]:/);
  });

  test('the form explains itself, and keeps the hold through a reload', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'Continue to payment' }).click();
    await expect(page.getByText('Enter your first name')).toBeVisible();

    await page.getByLabel('First name').fill('Ada');
    await page.getByLabel('Last name').fill('Byron');
    await page.getByLabel('Email').fill('not an email');
    await page.getByRole('button', { name: 'Continue to payment' }).click();
    await expect(page.getByText('Enter an email address')).toBeVisible();

    await page.getByLabel('Email').fill('ada@example.com');
    await page.getByRole('button', { name: 'Continue to payment' }).click();

    // Riverside's Stripe account is a stand-in, so payment stops here, with nobody charged.
    await expect(page.getByText("You haven't been charged")).toBeVisible();

    await page.reload();
    await expect(page.getByLabel('Email')).toHaveValue('ada@example.com');
  });

  test('changing tickets gives the hold back', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'Change tickets' }).click();
    await expect(page).toHaveURL(/riverside-festival-2027$/);
  });

  test('a free ticket goes straight to an order', async ({ page }) => {
    await page.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

    const tickets = page.getByRole('region', { name: 'Tickets' });

    await tickets.getByRole('button', { name: 'One more Free Pre-show Talk' }).click();
    await tickets.getByRole('button', { name: 'Continue with 1 ticket' }).click();
    await page.getByLabel('First name').fill('Ada');
    await page.getByLabel('Last name').fill('Byron');
    await page.getByLabel('Email').fill('ada@example.com');
    await page.getByRole('button', { name: 'Get tickets' }).click();

    await expect(page.getByRole('heading', { name: "You're going!" })).toBeVisible();
    await expect(page.getByText(/TP-[A-Z2-9]{6}/)).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: "You're going!" })).toBeVisible();

    await page.getByRole('link', { name: 'View your tickets' }).click();
    await expect(page.getByRole('heading', { name: 'Moonlight Jazz Night' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'QR code for Free Pre-show Talk' })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/Quote [A-Z2-9]{8}/)).toBeVisible();

    await page.goto(page.url().split('#')[0] ?? '');
    await expect(page.getByRole('heading', { name: "We can't open this order" })).toBeVisible();
  });

  test('the confirmation email links to the tickets', async ({ page, request }) => {
    const email = `buyer-${String(Date.now())}@example.com`;

    await page.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

    const tickets = page.getByRole('region', { name: 'Tickets' });

    await tickets.getByRole('button', { name: 'One more Free Pre-show Talk' }).click();
    await tickets.getByRole('button', { name: 'Continue with 1 ticket' }).click();
    await page.getByLabel('First name').fill('Ada');
    await page.getByLabel('Last name').fill('Byron');
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: 'Get tickets' }).click();
    await expect(page.getByRole('heading', { name: "You're going!" })).toBeVisible();

    const findLink = async () => {
      const search = await request.get(`${MAILPIT}/api/v1/search?query=to:${email}`);
      const { messages } = (await search.json()) as { messages: { ID: string }[] };
      const id = messages[0]?.ID;

      if (!id) {
        return '';
      }

      const message = await request.get(`${MAILPIT}/api/v1/message/${id}`);
      const { HTML } = (await message.json()) as { HTML: string };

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
