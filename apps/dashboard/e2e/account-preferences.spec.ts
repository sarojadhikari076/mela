import { expect, FINANCE, NEW_ORGANISER_STATE, signIn, test } from './support';

/**
 * Account › Preferences and Notifications (decisions 845 and 846), as the new organiser, whose
 * choices no other test reads: each control saves as it changes, with a "Saved" toast.
 */
test.describe('as an owner', () => {
  test.use({ storageState: NEW_ORGANISER_STATE });

  test('the start page saves as it is chosen, and signing in opens it', async ({ page }) => {
    await page.goto('/account/preferences');

    const openOn = page.getByRole('button', { name: /Open on/ });

    await expect(openOn).toContainText('Home');
    await openOn.click();
    await page.getByRole('option', { name: 'Events', exact: true }).click();
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('button', { name: /Open on/ })).toContainText('Events');

    // Where a sign-in with nothing else asked for lands.
    await page.goto('/start');
    await expect(page).toHaveURL('/events');

    // Back as it was, so the next sign-in here opens on Home.
    await page.goto('/account/preferences');
    await page.getByRole('button', { name: /Open on/ }).click();
    await page.getByRole('option', { name: 'Home', exact: true }).click();
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await page.goto('/start');
    await expect(page).toHaveURL('/');
  });

  test('an email switched off stays off, and what must reach them says so', async ({ page }) => {
    await page.goto('/account/notifications');

    const refunds = page.getByRole('switch', { name: 'Refunds owed' });

    // The switch's own track takes the press, as a person's would; the input sits behind it.
    const press = () => page.getByText('Refunds owed', { exact: true }).click();

    await expect(refunds).toBeChecked();
    await press();
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('switch', { name: 'Refunds owed' })).not.toBeChecked();
    await expect(page.getByText('Payout held or failed')).toBeVisible();
    await expect(page.getByText('Always sent')).toHaveCount(3);

    await press();
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  });
});

test.describe('as finance', () => {
  test('only the emails finance is sent are offered', async ({ page }) => {
    await signIn(page, FINANCE);
    await page.goto('/account/notifications');

    // The seed has finance reading payouts in Finance rather than by email.
    await expect(page.getByRole('switch', { name: 'Payout sent' })).not.toBeChecked();
    await expect(page.getByRole('switch', { name: 'Refunds owed' })).toBeChecked();
    await expect(page.getByRole('switch', { name: 'Urgent report' })).toHaveCount(0);
  });
});
