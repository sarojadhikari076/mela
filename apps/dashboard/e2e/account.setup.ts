import {
  chooseFilter,
  expect,
  test as setup,
  ADMIN,
  NAME,
  NEW_ORGANISER_STATE,
  organizationName,
  organiserEmail,
  PASSWORD,
  signIn,
  STORAGE_STATE,
} from './support';

setup('sign in as the seeded admin', async ({ page }) => {
  await signIn(page, ADMIN);
  await expect(page.getByText('Welcome back, Admin.')).toBeVisible();
  await page.context().storageState({ path: STORAGE_STATE });
});

setup('a new organiser has to create an organisation first', async ({ page }) => {
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill(NAME);
  await page.getByLabel('Email', { exact: true }).fill(organiserEmail());
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL('/organizations/new');
  await page.goto('/events');
  await expect(page).toHaveURL('/organizations/new');

  // A dev server can still be hydrating here, and text typed before that doesn't reach the form.
  await expect(async () => {
    await page.getByLabel('Organisation name').fill(organizationName());
    await expect(page.getByLabel('Web address')).toHaveValue(/^riverside-\d+$/, { timeout: 1_000 });
  }).toPass();
  // Asked, never assumed: it is where the Stripe account opens (decision 433).
  await chooseFilter(page, 'Currency', 'Pounds sterling (GBP)');
  await page.getByRole('button', { name: 'Create organisation' }).click();

  // A new organisation's home is the way to a first sale, not charts with nothing in them.
  await expect(page.getByRole('heading', { name: 'Welcome, Playwright' })).toBeVisible();
  await expect(page.getByText(`You're managing ${organizationName()}.`)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Get started' })).toContainText(
    'Create your first event',
  );
  await page.context().storageState({ path: NEW_ORGANISER_STATE });
});
