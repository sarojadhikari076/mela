import { chooseFilter, expect, test, createEvent, FINANCE, signIn, STORAGE_STATE } from './support';

test.describe('as the owner', () => {
  test.use({ storageState: STORAGE_STATE });

  test('sensitive changes appear as plain sentences, and can be filtered', async ({ page }) => {
    const name = `E2E Audited ${String(Date.now())}`;

    await createEvent(page, name);
    await page.getByRole('button', { name: 'More event actions' }).click();
    await page.getByRole('menuitem', { name: 'Archive event' }).click();
    await page.getByRole('button', { name: 'Archive event', exact: true }).click();
    await expect(page.getByText('This event is archived')).toBeVisible();

    // Activity is a page of Settings since decision 841. The event's own Settings is in the
    // sidebar too, under its select, and the organisation's comes last (decision 890).
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Settings', exact: true })
      .last()
      .click();
    await page
      .getByRole('navigation', { name: 'Settings pages' })
      .getByRole('link', { name: 'Activity' })
      .click();
    await expect(page).toHaveURL('/settings/activity');

    const row = page.getByRole('row', { name: new RegExp(`Archived ${name}`) });

    await expect(row).toContainText('admin@mela.com');

    await chooseFilter(page, 'Filter by category', 'Team');
    await expect(page).toHaveURL(/category=TEAM/);
    await expect(row).toBeHidden();

    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(row).toBeVisible();
  });

  test('a hand-edited address still shows the log', async ({ page }) => {
    await page.goto('/audit-log?category=NOPE&page=nonsense');

    await expect(page.getByRole('grid', { name: 'Audit log' })).toBeVisible();
  });
});

test.describe('as finance', () => {
  test('the log is closed', async ({ page }) => {
    await signIn(page, FINANCE);
    await page.goto('/audit-log');

    await expect(page.getByText('Only owners and admins can see the audit log')).toBeVisible();
    await expect(page.getByRole('grid', { name: 'Audit log' })).toBeHidden();
  });
});
