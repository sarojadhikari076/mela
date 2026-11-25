import { chooseFilter, expect, MAILPIT_API, type Page } from './support';

type Mailbox = { messages: { ID: string; Subject: string }[] };

/**
 * The 6-digit code in the newest email to an address, read from Mailpit, which also proves the
 * outbox, the worker and delivery all ran (decision 761).
 */
export async function emailedCode(page: Page, to: string): Promise<string> {
  let code = '';

  await expect(async () => {
    const search = await page.request.get(
      `${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${to}" subject:"Mela code"`)}`,
    );
    const { messages } = (await search.json()) as Mailbox;

    code = /\b(\d{6})\b/.exec(messages[0]?.Subject ?? '')?.[1] ?? '';
    expect(code).not.toBe('');
  }).toPass({ timeout: 20_000 });

  return code;
}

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

type SignUpArgs = { name: string; email: string; password: string };

/** Signs up a new person and confirms the address by the emailed code, as anyone does. */
export async function signUpAndConfirm(
  page: Page,
  { name, email, password }: SignUpArgs,
): Promise<void> {
  await page.goto('/sign-up');
  // A code comes first, as a family signs up (decision 1123); a business may use a password.
  await page.getByRole('button', { name: 'Use a password instead' }).click();
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await page
    .getByRole('textbox')
    .first()
    .fill(await emailedCode(page, email));
  // An account with no organisation lands in Mine, its own workspace (decision 1123).
  await expect(page).toHaveURL('/mine');
}
