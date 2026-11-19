import { bikramSambatMonth, bikramSambatOfDate, dateInNepal } from '@mela/i18n';

import { ADMIN, DASHBOARD, expect, signIn, test, type Page } from './support';

/**
 * A venue's home, the forward book (doc 22, P1h; decision 679): what the coming week holds, the
 * holds about to lapse, and how much of this month's saait is sold, on a phone. Utsav's seed fills
 * the week (`seed/palace-forward-book.ts`: Basnet confirmed in two days, Lama held and lapsing
 * tomorrow); Sagun Banquet has halls and nothing booked. What each figure counts is proved in
 * `apps/api/test/forward-book.test.ts`; here, that the home shows it.
 *
 * Sessions of their own, so switching venues never moves the shared admin session.
 */
test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 375, height: 812 } });

/** Signs in as the admin and makes one of its venues active. */
async function homeOf(page: Page, organizationSlug: string) {
  await signIn(page, ADMIN);

  const response = await page.request.post(`${DASHBOARD}/v1/auth/organization/set-active`, {
    headers: { Origin: DASHBOARD },
    data: { organizationSlug },
  });

  expect(response.ok()).toBe(true);
  await page.goto('/');
}

/** This BS month as the home names it, such as "Mangsir 2083". */
function thisMonth(): string {
  const today = bikramSambatOfDate(dateInNepal(new Date()));

  if (!today) {
    throw new Error('Today is outside the Bikram Sambat table');
  }

  return `${bikramSambatMonth(today.month)} ${String(today.year)}`;
}

test('a palace’s home shows the week, the holds about to lapse, the saait sold and the money', async ({
  page,
}) => {
  await homeOf(page, 'utsav-party-palace');

  await expect(page.getByRole('heading', { name: 'This week’s functions' })).toBeVisible();
  // Basnet is in the week; Lama is in the week and among the holds lapsing soon.
  await expect(page.getByText('Basnet family', { exact: true })).toHaveCount(1);
  await expect(page.getByText('Lama family', { exact: true })).toHaveCount(2);
  await expect(page.getByText(`Saait sold, ${thisMonth().split(' ')[0] ?? ''}`)).toBeVisible();
  // The title is the week in a sentence (decision 824), and the calls are one list.
  await expect(
    page.getByRole('heading', { level: 1, name: / this week · Rs\s[\d,]+ due$/ }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Needs you' })).toBeVisible();
  // A month with saait days counts them; one with none, such as Poush, says so.
  await expect(
    page.getByText(
      new RegExp(`^${thisMonth()} has (\\d+ saait slots? and you’ve sold \\d+|no saait days)\\.$`),
    ),
  ).toBeVisible();
  await expect(page.getByText('Advances held')).toBeVisible();
  await expect(page.getByText('Due this week')).toBeVisible();

  // A phone's width, and no sideways scroll for the saait grid.
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(
    false,
  );
});

test('a venue with nothing booked says so in each part of its home', async ({ page }) => {
  await homeOf(page, 'sagun-banquet');

  await expect(page.getByText('No functions this week.')).toBeVisible();
  await expect(page.getByText('No holds ending, enquiries or families waiting.')).toBeVisible();
  await expect(page.getByText(/(and you’ve sold 0|has no saait days)\.$/).first()).toBeVisible();
});
