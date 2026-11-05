import { test as base, expect, type Locator, type Page } from '@playwright/test';

/** Our own apps, which mark the page once React has hydrated it. Mailpit and Stripe don't. */
const HYDRATED_ORIGINS = /^http:\/\/localhost:300[0-2]$/;

/**
 * Waits until React has hydrated and every streamed section has arrived. Typing into a form before
 * hydration is lost, and a section still streaming exists twice for a moment: once hidden, waiting
 * to be swapped in.
 */
export async function untilHydrated(page: Page): Promise<void> {
  if (HYDRATED_ORIGINS.test(new URL(page.url()).origin)) {
    // A section that was abandoned, as by Not found, leaves an empty one behind, so only waiting
    // content counts.
    await page.waitForFunction(
      () =>
        document.documentElement.dataset.hydrated === 'true' &&
        [...document.querySelectorAll('div[hidden][id^="S:"]')].every((segment) =>
          [...segment.children].every(({ tagName }) => tagName === 'TEMPLATE'),
        ),
    );
  }
}

/**
 * Every test fails on an uncaught page error, such as a hydration mismatch. Loading or reloading a
 * page waits for hydration, so a test never acts before the page can respond.
 */
export const test = base.extend<{ noPageErrors: undefined }>({
  page: async ({ page }, provide) => {
    const goto = page.goto.bind(page);
    const reload = page.reload.bind(page);

    page.goto = async (...args) => {
      const response = await goto(...args);

      await untilHydrated(page);

      return response;
    };
    page.reload = async (...args) => {
      const response = await reload(...args);

      await untilHydrated(page);

      return response;
    };
    await provide(page);
  },
  noPageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];

      page.on('pageerror', ({ message }) => {
        // React's development-only timing can throw this during a redirect. Production has none.
        if (!message.includes('cannot have a negative time stamp')) {
          errors.push(message);
        }
      });
      await use(undefined);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
export type { Page };

/** The shared local account from `pnpm db:seed`, so anyone can see what these tests create. */
export const ADMIN = { email: 'admin@ticketpulse.com', password: 'Admin@123' };
export const FINANCE = { email: 'finance@ticketpulse.com', password: 'Admin@123' };
export const SEEDED_ORGANIZATION = { name: 'Riverside Events', slug: 'riverside-events' };

export const STORAGE_STATE = '.playwright/admin.json';

/** Only for journeys that need someone new, such as creating a first organisation. */
export const NEW_ORGANISER_STATE = '.playwright/new-organiser.json';
export const NAME = 'Playwright Organiser';
export const PASSWORD = 'e2e-only-test-password';

export function organiserEmail(): string {
  const email = process.env.E2E_EMAIL;

  if (!email) {
    throw new Error('E2E_EMAIL is not set');
  }

  return email;
}

/** Unique per run, because the web address it produces is unique across the platform. */
export function organizationName(): string {
  return `Riverside ${organiserEmail().replace(/\D/g, '')}`;
}

/** The first of the sidebar's two pickers. Pass the phone drawer to look inside it. */
export const organizationPicker = (scope: Page | Locator) =>
  scope.locator('[data-slot="autocomplete-trigger"]').first();

/** Types into a segmented date field: day, month, year, hour, minute. */
export async function fillDateTime(page: Page, label: string, digits: string) {
  await page.getByRole('group', { name: label }).getByRole('spinbutton').first().click();
  await page.keyboard.type(digits);
}

export async function fillEvent(page: Page, name: string) {
  await page.getByLabel('Event name').fill(name);
  await page.getByLabel('Description').fill('Three days by the river.');
  await fillDateTime(page, 'Starts', '020720271900');
  await fillDateTime(page, 'Ends', '040720272200');
  await page.getByLabel('Venue').fill('Riverside Park');
  await page.getByLabel('Address').fill('1 River Road');
  await page.getByLabel('City').fill('Bristol');
}

export async function createEvent(page: Page, name: string) {
  await page.goto('/events/new');
  await fillEvent(page, name);
  await page.getByRole('main').getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

/** Picks an option from a filter above a list, which waits for the page to hydrate first. */
export async function chooseFilter(page: Page, label: string, option: string) {
  const filter = page.getByRole('button', { name: new RegExp(label) });

  await expect(async () => {
    await filter.click();
    await expect(page.getByRole('option', { name: option, exact: true })).toBeVisible({
      timeout: 1_000,
    });
  }).toPass();
  await page.getByRole('option', { name: option, exact: true }).click();
}

/** Opens a seeded event from its card, as an organiser would. */
export async function openEvent(page: Page, name: string) {
  await page.goto('/events');
  await page.getByRole('link', { name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

type SignInArgs = { email: string; password: string };

export async function signIn(page: Page, { email, password }: SignInArgs) {
  await page.goto('/sign-in');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/');
}
