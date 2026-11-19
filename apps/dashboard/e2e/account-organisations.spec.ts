import { expect, SEEDED_ORGANIZATION, STORAGE_STATE, test } from './support';

/**
 * Account › Organisations (decision 848), as the seeded admin, without leaving anything: the
 * shared admin's teams are every other test's world. Leaving itself is proved by the API's
 * `leave-organization.test.ts`, the last-owner race included.
 */
test.use({ storageState: STORAGE_STATE });

test('each organisation shows the role held, and only one that can be left offers to', async ({
  page,
}) => {
  await page.goto('/account/organisations');

  const riverside = page.getByRole('listitem', { name: SEEDED_ORGANIZATION.name });

  // The one being worked in, which admin@ alone owns: nothing to switch to, and no Leave.
  await expect(riverside).toContainText('Current');
  await expect(riverside).toContainText('Owner · Only owner');
  await expect(riverside.getByRole('button', { name: /^Actions for / })).toHaveCount(0);

  // Dhun Live, where admin@ is an admin, can be switched to or left, and leaving asks first.
  const dhun = page.getByRole('listitem', { name: 'Dhun Live' });

  await expect(dhun).toContainText('Admin');
  await dhun.getByRole('button', { name: 'Actions for Dhun Live' }).click();
  await expect(page.getByRole('menuitem', { name: 'Switch to' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Leave' }).click();

  const question = page.getByRole('alertdialog', { name: 'Leave Dhun Live?' });

  await expect(question).toContainText('You’ll lose access straight away.');
  await question.getByRole('button', { name: 'Stay' }).click();
  await expect(question).toBeHidden();
  await expect(dhun).toBeVisible();
});
