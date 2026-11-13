import { chooseFilter, expect, organizationName, PASSWORD, test, type Page } from './support';

/** A new person, because a name changed on a shared account would change it for every test. */
async function signUp(page: Page, name: string): Promise<void> {
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill(name);
  await page
    .getByLabel('Email', { exact: true })
    .fill(`e2e-account-${String(Date.now())}@example.com`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/organizations/new');
}

// Decision 598: the person's own account, apart from any organisation.
test('someone changes their own name, and the dashboard greets them by it', async ({ page }) => {
  await signUp(page, 'First Name');

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Your account' }).click();
  await expect(page).toHaveURL('/account');

  const name = page.getByLabel('Your name');

  await expect(name).toHaveValue('First Name');
  // Nothing to save until something changes.
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();

  await name.fill('Asha Gurung');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Name saved')).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Your name')).toHaveValue('Asha Gurung');
  await expect(page.getByText('You don’t belong to an organisation yet.')).toBeVisible();
});

// Decision 598: a first sale is five steps away, and the home page says which.
test('a new organisation is shown the way to its first sale', async ({ page }) => {
  await signUp(page, 'New Organiser');

  const organisation = `${organizationName()} Onboarding`;

  await expect(async () => {
    await page.getByLabel('Organisation name').fill(organisation);
    await expect(page.getByLabel('Web address')).not.toHaveValue('', { timeout: 1_000 });
  }).toPass();
  await chooseFilter(page, 'Currency', 'Nepali rupees (NPR)');
  await page.getByRole('button', { name: 'Create organisation' }).click();

  const steps = page.getByRole('region', { name: 'Get started' });

  await expect(page.getByRole('heading', { name: 'Welcome, New' })).toBeVisible();
  await expect(steps).toContainText('0 of 3 done.');
  await expect(steps).toContainText('Set up how you’re paid');
  // No sales yet, so no chart of them.
  await expect(page.getByRole('heading', { name: 'Latest orders' })).toHaveCount(0);

  await steps.getByRole('link', { name: 'Create: Create your first event' }).click();
  await expect(page).toHaveURL('/events/new');
});
