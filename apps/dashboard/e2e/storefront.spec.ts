import { expect, test } from './support';

const STOREFRONT = 'http://localhost:3000';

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
