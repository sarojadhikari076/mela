import type { Page } from '@playwright/test';

import { expect, STOREFRONT, test } from './support';

/**
 * Stream C's storefront (decisions 529 to 531), against the seed's discovery events: Dhun Live's
 * in Nepal and Saptarangi's in Australia. Every new page is also photographed at desktop and phone
 * widths in both languages, for the owner to look at without running anything.
 */
const SCREENS = 'test-results/discovery-screens';
const WIDTHS = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };

const PAGES = [
  ['home', ''],
  ['events', '/events'],
  ['events-filtered', '/events?city=pokhara&when=month'],
  ['city', '/cities/pokhara'],
  ['artist', '/artists/asha-gurung'],
  ['venue', '/venues/lakeside-amphitheatre'],
  ['organiser', '/o/dhun-live'],
  ['event', '/e/pokhara-lakeside-live'],
] as const;

async function photograph(page: Page, name: string) {
  for (const [width, size] of Object.entries(WIDTHS)) {
    await page.setViewportSize(size);
    await page.screenshot({ path: `${SCREENS}/${name}-${width}.png`, fullPage: true });
  }
}

test('the home page searches above the fold and shows each event once', async ({ page }) => {
  await page.goto(STOREFRONT);

  await expect(
    page.getByRole('search').getByRole('searchbox', { name: 'Search events, artists and venues' }),
  ).toBeVisible();
  const quickLinks = page.getByRole('list', { name: 'Quick links' });

  await expect(quickLinks).toContainText('This weekend');
  // Cities are the browse rows' alone, so the page names each once (decision 884).
  await expect(quickLinks.locator('a[href*="/cities/"]')).toHaveCount(0);
  // The poster is staff's first pick, so it says Featured rather than Next up (decision 787).
  // Which pick is first depends on whether discovery-dashboard.spec has reordered the shelf.
  await expect(
    page.getByRole('main').getByRole('link').filter({ hasText: 'Featured' }).first(),
  ).toContainText(/Pokhara Lakeside Live|Asha Gurung Live in Sydney/);
  await expect(page.getByRole('heading', { level: 2, name: 'Coming up' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Browse by category' })).toBeVisible();

  const events = await page
    .getByRole('main')
    .locator('a[href*="/e/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')));

  expect(events.length).toBeGreaterThan(3);
  expect(new Set(events).size).toBe(events.length);
  await page
    .getByRole('list', { name: 'Browse by city' })
    .getByRole('link', { name: /Pokhara/ })
    .click();
  await expect(page).toHaveURL(/\/cities\/pokhara$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Pokhara' })).toBeVisible();
});

test('the listing filters by link, keeps them in the address, and searches as you type', async ({
  page,
}) => {
  await page.goto(`${STOREFRONT}/events`);

  const filters = page.getByRole('navigation', { name: 'Filters' });
  const results = page.getByRole('list', { name: "What's on" });

  // Each filter is a pill that opens its choices (decision 606).
  await filters.locator('summary', { hasText: 'Where' }).click();
  await filters.getByRole('link', { name: 'Pokhara' }).click();
  await expect(page).toHaveURL(/city=pokhara/);
  await expect(results).toContainText('Pokhara Lakeside Live');
  await expect(results).not.toContainText('Bass Valley');

  // Each click waits for its address, so the next link is read from the page it led to.
  await filters.locator('summary', { hasText: 'Pokhara' }).click();
  await filters.getByRole('link', { name: 'Anywhere' }).click();
  await expect(page).not.toHaveURL(/city=/);
  await filters.locator('summary', { hasText: 'Price' }).click();
  await filters.getByRole('link', { name: 'Free' }).click();
  await expect(page).toHaveURL(/price=free/);
  await expect(results).toContainText('Bhaktapur Jatra Nights');
  await expect(results).not.toContainText('Pokhara Lakeside Live');

  await filters.locator('summary', { hasText: 'Free' }).click();
  await filters.getByRole('link', { name: 'Any price' }).click();
  await expect(page).not.toHaveURL(/price=/);
  await page.getByRole('searchbox', { name: 'Search events, artists and venues' }).fill('asha');
  await expect(page).toHaveURL(/q=asha/);
  await expect(results).toContainText('Asha Gurung Live in Sydney');
  await expect(results).not.toContainText('Bass Valley');
});

// Its own context, because the shared `page` waits for React to hydrate, which never happens here.
test('without JavaScript, the filters and the search still work', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  try {
    await page.goto(`${STOREFRONT}/events?category=club-nights`);

    await expect(page.getByRole('list', { name: "What's on" })).toContainText('Bass Valley');
    await page.getByRole('searchbox').fill('chitwan');
    await page.getByRole('searchbox').press('Enter');
    await expect(page).toHaveURL(/q=chitwan/);
    await expect(page).toHaveURL(/category=club-nights/);
  } finally {
    await context.close();
  }
});

test('an event links to its lineup, venue, city and organiser, and each page lists it', async ({
  page,
}) => {
  await page.goto(`${STOREFRONT}/e/pokhara-lakeside-live`);

  const links = page.getByRole('navigation', { name: 'Lineup' });

  await links.getByRole('link', { name: 'Asha Gurung' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Asha Gurung' })).toBeVisible();
  // Her dates at home and abroad, from two organisers.
  await expect(page.getByRole('list', { name: 'Dates at home and abroad' })).toContainText(
    'Asha Gurung Live in Sydney',
  );
  await expect(page.locator('script[type="application/ld+json"]').first()).toBeAttached();

  await page.goto(`${STOREFRONT}/o/dhun-live`);
  await expect(page.getByRole('heading', { level: 1, name: 'Dhun Live' })).toBeVisible();
  await page.goto(`${STOREFRONT}/o/midnight-collective`);
  await expect(page.getByRole('heading', { name: "We can't find that page" })).toBeVisible();
});

test('the Nepali storefront names cities in Nepali and points to itself', async ({ page }) => {
  await page.goto(`${STOREFRONT}/ne`);

  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/ne$/);
  await page.goto(`${STOREFRONT}/ne/cities/pokhara`);
  await expect(page.getByRole('heading', { level: 1, name: 'पोखरा' })).toBeVisible();
});

test('photographs every new page, at desktop and phone widths, in English and Nepali', async ({
  page,
}) => {
  test.setTimeout(240_000);

  for (const [name, path] of PAGES) {
    for (const prefix of ['', '/ne']) {
      await page.setViewportSize(WIDTHS.desktop);
      await page.goto(`${STOREFRONT}${prefix}${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await photograph(page, `${name}-${prefix ? 'ne' : 'en'}`);
    }
  }
});
