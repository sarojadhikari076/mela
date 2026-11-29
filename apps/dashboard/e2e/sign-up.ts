import { chooseFilter, expect, signInByEmail, type Page } from './support';

type NewOrganisation = {
  name: string;
  /** The card's title: `Events`, `A venue` or `Both`. */
  offers?: 'Events' | 'A venue' | 'Both';
  /** As the browser names it. The browser's zone picks one first, so it is always chosen. */
  country?: string;
};

/**
 * Fills the setup form on `/organizations/new` and creates it (decision 763). It lands where that
 * kind of organisation starts: a first event, its halls, or home.
 */
export async function createOrganisation(
  page: Page,
  { name, offers = 'Events', country = 'United Kingdom' }: NewOrganisation,
): Promise<void> {
  if (!page.url().endsWith('/organizations/new')) {
    await page.goto('/organizations/new');
  }

  // A dev server can still be hydrating here, and text typed before that doesn't reach the form:
  // the address under the name follows it only once it has.
  await expect(async () => {
    await page.getByLabel('Organisation name').fill(name);
    await expect(page.getByText('/o/…')).toHaveCount(0, { timeout: 1_000 });
  }).toPass();
  await page
    .locator('label[data-slot="radio-content"]', { hasText: new RegExp(`^${offers}`) })
    .click();
  await chooseFilter(page, 'Country', country);
  await page.getByRole('button', { name: 'Create organisation' }).click();
}

type SignUpArgs = { name: string; email: string };

/**
 * Makes a new person's account the way anyone does (ADR 0015): a code to an address, then the name
 * it asks once. With no organisation yet, they land on Welcome, the way to set one up.
 */
export async function signUpAndConfirm(page: Page, { name, email }: SignUpArgs): Promise<void> {
  await page.goto('/sign-up');
  await signInByEmail(page, email);
  await page.getByRole('textbox', { name: 'Your name' }).fill(name);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL('/welcome');
}
