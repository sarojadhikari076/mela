import { chooseFilter, expect, organiserEmail, PASSWORD, test, type Page } from './support';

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
