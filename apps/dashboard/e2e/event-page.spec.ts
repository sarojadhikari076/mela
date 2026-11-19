import { addOne, expect, STOREFRONT, test } from './support';

/** The event page's two layouts (decision 791): a panel beside the details, or a bar on a phone. */
test('on a phone, the basket bar points to the tickets and the panel footer is gone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${STOREFRONT}/e/dhun-nights-kathmandu-2027`);

  const basket = page.getByRole('region', { name: 'Your basket' });

  await expect(basket).toHaveCount(1);
  // A free student ticket beside paid ones, said as the event's card says it (decision 788).
  await expect(basket).toContainText(/Free · from Rs\s1,575/);
  await expect(basket.getByRole('link', { name: 'Get tickets' })).toHaveAttribute(
    'href',
    '#tickets',
  );
});

test('on a laptop, the ticket panel stays in view and its footer is the basket', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${STOREFRONT}/e/dhun-nights-kathmandu-2027`);

  const tickets = page.getByRole('region', { name: 'Tickets' });
  const basket = page.getByRole('region', { name: 'Your basket' });
  // The hero runs across the page, and the panel starts under it, beside the details (decision 880).
  const title = await page.getByRole('heading', { level: 1 }).boundingBox();
  const panel = await tickets.boundingBox();

  expect(panel?.y ?? 0).toBeGreaterThan((title?.y ?? 0) + (title?.height ?? 0));
  await expect(basket.getByRole('button', { name: 'Choose tickets' })).toBeDisabled();
  await addOne(tickets, 'General entry');
  await expect(basket).toContainText('1 ticket · all fees included');
  // Reading down the details leaves the panel, and its Continue, in view beside them.
  await page
    .getByRole('heading', { level: 2, name: 'Organiser', exact: true })
    .scrollIntoViewIfNeeded();
  await expect(basket.getByRole('button', { name: 'Continue' })).toBeInViewport();
});
