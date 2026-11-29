import { createOrganisation, signUpAndConfirm } from './sign-up';
import { expect, organizationName, signInByEmail, test, type Page } from './support';

/** A new person, because a name changed on a shared account would change it for every test. */
async function signUp(page: Page, name: string): Promise<void> {
  await signUpAndConfirm(page, {
    name: name,
    email: `e2e-account-${String(Date.now())}@example.com`,
  });
}

// Decision 598: the person's own account, apart from any organisation.
test('someone changes their own name, and the dashboard greets them by it', async ({ page }) => {
  await signUp(page, 'First Name');

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Account settings' }).click();
  await expect(page).toHaveURL('/account');

  const name = page.getByLabel('Your name');

  await expect(name).toHaveValue('First Name');
  // Nothing to save until something changes: the save bar appears then (decision 844).
  const saveBar = page.getByRole('region', { name: 'Unsaved changes' });

  await expect(saveBar).toBeHidden();
  await name.fill('Asha Gurung');
  await saveBar.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Name saved')).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Your name')).toHaveValue('Asha Gurung');
  await page.goto('/account/organisations');
  await expect(page.getByText('You don’t belong to an organisation yet.')).toBeVisible();
});

// Decision 598: a first sale is five steps away, and the home page says which.
test('a new organisation is shown the way to its first sale', async ({ page }) => {
  await signUp(page, 'New Organiser');

  const organisation = `${organizationName()} Onboarding`;

  await createOrganisation(page, { name: organisation, country: 'Nepal' });
  await expect(page).toHaveURL('/events/new');
  await page.goto('/');

  const steps = page.getByRole('region', { name: 'Get started' });

  await expect(page.getByRole('heading', { name: 'Welcome, New' })).toBeVisible();
  // The account and the organisation are done already (decision 765).
  await expect(steps).toContainText('2 of 5 required');
  // Rupees are paid out once Mela has checked who is paid, which never blocks (UX-4).
  await expect(steps).toContainText('Verify identity for payouts');
  await expect(steps).not.toContainText('Stripe');
  // No sales yet, so no chart of them.
  await expect(page.getByRole('heading', { name: 'Latest orders' })).toHaveCount(0);

  // Each member can hide it, and take that back at once.
  await steps.getByRole('button', { name: 'Hide' }).click();
  await expect(steps).toBeHidden();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(steps).toBeVisible();

  await steps.getByRole('link', { name: /Create your first event/ }).click();
  await expect(page).toHaveURL('/events/new');
});

// Decision 767: a person deletes their own account behind their address typed back.
test('someone deletes their own account, and can’t sign in with it again', async ({ page }) => {
  const email = `e2e-delete-${String(Date.now())}@example.com`;

  await signUpAndConfirm(page, { name: 'Leaving Soon', email });
  await page.goto('/account');
  await page.getByRole('button', { name: 'Delete account' }).click();

  const sheet = page.getByRole('alertdialog', { name: 'Delete your account?' });
  const confirm = sheet.getByRole('button', { name: 'Delete account' });

  await expect(confirm).toBeDisabled();
  await sheet.getByLabel('Type your email to confirm').fill(email);
  await confirm.click();
  await expect(page).toHaveURL(/\/sign-in/);

  // Its address makes a new, empty account rather than opening the old one: the person who
  // signed up is gone, with everything of theirs.
  await signInByEmail(page, email);
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeVisible();
});
