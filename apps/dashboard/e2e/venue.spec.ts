import type { Locator } from '@playwright/test';

import {
  ADMIN,
  chooseFilter,
  expect,
  organiserEmail,
  PASSWORD,
  signIn,
  test,
  type Page,
} from './support';

/**
 * Mela for venues (doc 22). A palace says it runs a venue's bookings when it signs up, and from then
 * on its menus are its venue's, with no page a ticket sale makes (decision 670).
 *
 * A session of its own, and an account of its own: a palace owner signing up is the journey, and
 * a new organisation becomes its account's active one, which the shared sessions mustn't see.
 */
test.use({ storageState: { cookies: [], origins: [] } });

const PALACE_NAME = `Utsav ${organiserEmail().replace(/\D/g, '')}`;

const mainMenu = (page: Page) => page.getByRole('navigation', { name: 'Main' }).first();

/**
 * A HeroUI radio's own label is what is pressed: `Radio.Content` lies over the input, so Playwright
 * rightly won't click the input itself (the brand colour test has the same note).
 */
const choose = (page: Page, name: RegExp) =>
  page.locator('label[data-slot="radio-content"]', { hasText: name }).click();

async function signUpAsPalace(page: Page) {
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill('Sita Shrestha');
  await page.getByLabel('Email', { exact: true }).fill(organiserEmail().replace('@', '+palace@'));
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/organizations/new');

  // A dev server can still be hydrating here, and a click before that doesn't reach the form.
  await expect(async () => {
    await choose(page, /Running a venue’s bookings/);
    await expect(page.getByRole('radio', { name: /Running a venue’s bookings/ })).toBeChecked({
      timeout: 1_000,
    });
  }).toPass();
  await page.getByLabel('Organisation name').fill(PALACE_NAME);
  await chooseFilter(page, 'Currency', 'Nepali rupees (NPR)');
  await page.getByRole('button', { name: 'Create organisation' }).click();
}

test('a palace signs up as a venue, and its menus show no ticket pages', async ({ page }) => {
  await signUpAsPalace(page);

  await expect(page.getByRole('heading', { name: 'Welcome, Sita' })).toBeVisible();
  await expect(page.getByText(`You're running ${PALACE_NAME}’s halls on Mela.`)).toBeVisible();

  const menu = mainMenu(page);

  await expect(menu.getByRole('link', { name: 'Settings' })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Team' })).toBeVisible();

  for (const ticketPage of ['Events', 'Orders', 'Audience', 'Finance', 'Payouts']) {
    await expect(menu.getByRole('link', { name: ticketPage, exact: true })).toHaveCount(0);
  }

  // Nothing about a first sale: a venue has no event to make and nothing for Mela to pay out.
  await expect(page.getByRole('region', { name: 'Get started' })).not.toContainText(
    'Create your first event',
  );

  // Settings says what it offers, and changing it brings ticketing's menus back beside the venue.
  await page.goto('/settings');
  await expect(page.getByRole('radio', { name: /Running a venue’s bookings/ })).toBeChecked();
  await choose(page, /^Both/);
  await page.getByRole('button', { name: 'Save what you offer' }).click();
  await expect(page.getByText('Your menus now show tickets and your venue')).toBeVisible();
  await expect(mainMenu(page).getByRole('link', { name: 'Events', exact: true })).toBeVisible();
});

const MANAGER = { email: 'manager@mela.com', password: 'Admin@123' };

/** A HeroUI time field is typed segment by segment, from its first: hours, minutes, AM or PM. */
async function typeTime(scope: Locator, label: string, keys: string) {
  await scope.getByRole('group', { name: label }).getByRole('spinbutton').first().click();
  await scope.page().keyboard.type(keys);
}

/** Utsav Party Palace is seeded with its halls and price card (`seed/palace-price-card.ts`). */
async function openUtsav(page: Page, account: typeof ADMIN) {
  await signIn(page, account);
  await page.getByRole('button', { name: 'Search' }).first().click();
  await page.getByRole('searchbox').fill('Utsav');
  await page.getByRole('option', { name: /^Switch to Utsav Party Palace/ }).click();
  await expect(page.getByText(/You're running Utsav Party Palace’s halls on Mela/)).toBeVisible();
  await expect(mainMenu(page).getByRole('link', { name: 'Halls and prices' })).toBeVisible();
  await page.goto('/venue');
  await expect(page.getByRole('heading', { level: 1, name: 'Halls and prices' })).toBeVisible();
}

/**
 * At the desktop's width, where a form is a centred card: on a phone it is a bottom sheet, which a
 * scroll to a lower field can dismiss (doc 20's traps). The phone layout is the screenshots' job.
 */
test('a palace sets up its halls, shifts and price card', async ({ page }) => {
  await openUtsav(page, ADMIN);

  // The seed's halls: two single halls, and the Grand Hall that joins them.
  const halls = page.getByRole('list', { name: 'Halls' });

  await expect(halls.getByText('Joins Shubha Hall + Mangal Hall')).toBeVisible();
  await expect(halls.getByText('300 seated · 450 standing')).toBeVisible();

  // A shift that runs past midnight says so.
  await page.getByRole('button', { name: 'Add shift' }).click();

  const shiftSheet = page.getByRole('dialog', { name: 'Add a shift' });

  await shiftSheet.getByLabel('Name').fill('Late night');
  await typeTime(shiftSheet, 'Starts', '0700p');
  await typeTime(shiftSheet, 'Ends', '0100a');
  await shiftSheet.getByRole('button', { name: 'Add shift' }).click();
  await expect(page.getByRole('list', { name: 'Shifts' })).toContainText('the next day');

  // A hall with a rent for that shift.
  await page.getByRole('button', { name: 'Add hall' }).click();

  const hallSheet = page.getByRole('dialog', { name: 'Add a hall' });

  await hallSheet.getByLabel('Name').fill('Garden');
  await hallSheet.getByLabel('Seated').fill('0');
  await hallSheet.getByLabel('Standing').fill('400');
  await hallSheet.getByLabel(/^Late night/).fill('45000');
  await hallSheet.getByRole('button', { name: 'Add hall' }).click();
  await expect(halls.getByText('Garden')).toBeVisible();
  await expect(halls).toContainText('Late night Rs');

  // A package and its menu, one line a dish.
  await page.getByRole('tab', { name: 'Price card' }).click();
  await page.getByRole('button', { name: 'Add package' }).click();

  const packageSheet = page.getByRole('dialog', { name: 'Add a package' });

  await packageSheet.getByLabel('Name').fill('Thakali');
  await packageSheet.getByLabel(/^Price a plate/).fill('2100');
  await packageSheet.getByLabel('At least (plates)').fill('200');
  await packageSheet.getByLabel('Menu').fill('Thakali thali\nGundruk soup');
  await packageSheet.getByRole('button', { name: 'Add package' }).click();

  const packages = page.getByRole('list', { name: 'Packages' });

  await expect(packages).toContainText('Thakali');
  // Packages list by price, so Thakali is found by name rather than by place.
  await expect(
    packages
      .getByRole('listitem')
      .filter({ hasText: 'Thakali' })
      .first()
      .getByRole('list', { name: 'Menu' }),
  ).toContainText('Gundruk soup');

  // The terms refuse keeping less the closer a cancellation is.
  await page.getByRole('tab', { name: 'Booking terms' }).click();
  await page.getByLabel('You keep (% of total)').last().fill('5');
  await page.getByRole('button', { name: 'Save terms' }).click();
  await expect(
    page.getByText('Keep more, not less, the closer a cancellation is to the date'),
  ).toBeVisible();
});

test('an event manager reads the price card and changes nothing on it', async ({ page }) => {
  await openUtsav(page, MANAGER);

  await expect(page.getByRole('list', { name: 'Halls' }).getByText('Grand Hall')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add hall' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Change / })).toHaveCount(0);
});
