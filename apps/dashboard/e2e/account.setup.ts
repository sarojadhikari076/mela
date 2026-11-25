import { createOrganisation, signUpAndConfirm } from './sign-up';
import {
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
  await expect(page.getByText(/^You're managing /)).toBeVisible();
  await page.context().storageState({ path: STORAGE_STATE });
});

setup('a new organiser starts in Mine and creates an organisation from it', async ({ page }) => {
  await signUpAndConfirm(page, { name: NAME, email: organiserEmail(), password: PASSWORD });
  // An organisation's pages need one; without, the person is in Mine (decision 1123).
  await page.goto('/events');
  await expect(page).toHaveURL('/mine');
  await page.getByRole('link', { name: 'Set it up' }).first().click();
  await expect(page).toHaveURL('/organizations/new');

  // The country sets pounds, where the Stripe account opens (decisions 433, 763).
  await createOrganisation(page, { name: organizationName() });

  // An organisation that sells tickets starts on its first event.
  await expect(page).toHaveURL('/events/new');

  // Its home is the way to a first sale, not charts with nothing in them.
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome, Playwright' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Get started' })).toContainText(
    'Create your first event',
  );
  await page.context().storageState({ path: NEW_ORGANISER_STATE });
});
