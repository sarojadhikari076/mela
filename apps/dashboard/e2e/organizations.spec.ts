import {
  expect,
  test,
  ADMIN,
  FINANCE,
  NEW_ORGANISER_STATE,
  organizationName,
  SEEDED_ORGANIZATION,
  signIn,
  STORAGE_STATE,
  openEvent,
} from './support';

test.describe('as the owner', () => {
  test.use({ storageState: STORAGE_STATE });

  test('the team page lists everyone and their roles', async ({ page }) => {
    await page.goto('/team');

    await expect(page.getByRole('row', { name: /Admin/ })).toContainText(ADMIN.email);
    await expect(page.getByRole('row', { name: /Admin/ })).toContainText('Owner');
    await expect(page.getByRole('row', { name: /Finn Finance/ })).toContainText('Finance');
    await expect(page.getByRole('row', { name: /Dee Door/ })).toContainText('Door staff');
  });

  test('settings shows the organisation and the role', async ({ page }) => {
    await page.goto('/settings');

    const organisation = page.getByRole('tabpanel', { name: 'General' });

    await expect(organisation).toContainText(SEEDED_ORGANIZATION.name);
    await expect(organisation).toContainText('Owner');
  });

  test('a taken web address is explained on the field', async ({ page }) => {
    await page.goto('/organizations/new');
    await page.getByLabel('Organisation name').fill(SEEDED_ORGANIZATION.name);
    await page.getByRole('button', { name: 'Create organisation' }).click();

    await expect(page.getByText('That web address is taken. Try another.')).toBeVisible();
    await expect(page).toHaveURL('/organizations/new');
  });
});

test.describe('as finance', () => {
  test('the team is hidden, and events are read-only', async ({ page }) => {
    await signIn(page, FINANCE);

    await page.goto('/team');
    await expect(page.getByText('Only owners and admins can see the team')).toBeVisible();

    await page.goto('/events');
    await expect(
      page.getByRole('link', { name: 'Moonlight Jazz Night', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Create event' })).toBeHidden();

    await openEvent(page, 'Moonlight Jazz Night');
    await expect(page.getByRole('region', { name: 'Capacity' })).toContainText('Main room');
    await expect(page.getByRole('link', { name: 'Edit event' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'More event actions' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Save changes' })).toBeHidden();

    await page.getByRole('link', { name: 'Tickets', exact: true }).click();
    await expect(page.getByTestId('ticket-Standard')).toContainText('£25.00');
    await expect(page.getByRole('button', { name: /^Add ticket/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Reorder Standard' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Standard actions' })).toBeHidden();

    await page.getByRole('link', { name: 'Capacity', exact: true }).click();
    await expect(page.getByRole('row', { name: /Main room/ })).toContainText('120');
    await expect(page.getByRole('button', { name: 'Add pool' })).toBeHidden();
  });
});

test.describe('as a new organiser', () => {
  // Creating organisations here keeps the admin's switcher clean.
  test.use({ storageState: NEW_ORGANISER_STATE });

  test('a second organisation can be created and switched between', async ({ page }) => {
    const second = `Second ${organizationName()}`;

    await page.goto('/');
    await page.getByRole('button', { name: /Switch organisation/ }).click();
    await page.getByRole('menuitem', { name: 'New organisation' }).click();
    await expect(page).toHaveURL('/organizations/new');

    await page.getByLabel('Organisation name').fill(second);
    await page.getByRole('button', { name: 'Create organisation' }).click();
    await expect(page.getByText(`You're managing ${second}.`)).toBeVisible();

    await page.getByRole('button', { name: /Switch organisation/ }).click();
    await page.getByRole('menuitem', { name: organizationName(), exact: true }).click();
    await expect(page.getByText(`You're managing ${organizationName()}.`)).toBeVisible();

    await page.reload();
    await expect(page.getByText(`You're managing ${organizationName()}.`)).toBeVisible();
  });
});
