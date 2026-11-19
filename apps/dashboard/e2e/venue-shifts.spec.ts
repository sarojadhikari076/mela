import { createOrganisation, signUpAndConfirm } from './sign-up';
import { expect, organiserEmail, PASSWORD, test } from './support';

/**
 * A new palace's first steps on Halls and prices (decision 827): the usual three shifts in one
 * press, each changeable after, and a first package that starts as Standard over 250 plates.
 *
 * A session and an account of its own, as `venue.spec.ts` has: a new organisation becomes its
 * account's active one, which the shared sessions mustn't see.
 */
test.use({ storageState: { cookies: [], origins: [] } });

test('a new palace adds the usual shifts in one press, and its first package starts from the usual card', async ({
  page,
}) => {
  await signUpAndConfirm(page, {
    name: 'Gita Karki',
    email: organiserEmail().replace('@', '+shifts@'),
    password: PASSWORD,
  });
  await createOrganisation(page, {
    name: `Mandap ${organiserEmail().replace(/\D/g, '')}`,
    offers: 'A venue',
    country: 'Nepal',
  });
  await expect(page).toHaveURL(/\/venue\?tab=halls/);

  await page.getByRole('button', { name: 'Add Morning, Whole day and Evening' }).click();

  const shifts = page.getByRole('list', { name: 'Shifts' });

  await expect(shifts.getByRole('listitem')).toHaveCount(3);
  await expect(shifts).toContainText('Morning');
  await expect(shifts).toContainText('Whole day');
  await expect(shifts).toContainText('Evening');

  // Each changeable after: the whole row opens its form.
  await shifts.getByRole('button', { name: 'Change Evening' }).click();
  await expect(page.getByRole('dialog').getByLabel('Name')).toHaveValue('Evening');
  await page.keyboard.press('Escape');

  await page.getByRole('tab', { name: 'Price card' }).click();
  await page.getByRole('button', { name: 'Add package' }).click();

  const packageSheet = page.getByRole('dialog', { name: 'Add a package' });

  await expect(packageSheet.getByLabel('Name')).toHaveValue('Standard');
  await expect(packageSheet.getByLabel('At least (plates)')).toHaveValue('250');
});
