import { ADMIN, expect, signIn, test } from './support';

/**
 * Refunds sent by hand (decision 465). An eSewa refund on Dhun Nights is seeded waiting
 * (`seed/refunds-by-hand.ts`), so the console has one to send.
 */
test.use({ storageState: { cookies: [], origins: [] } });

test('staff mark a refund sent from the wallet, with its reference, and it leaves the queue', async ({
  page,
}) => {
  await signIn(page, ADMIN);
  await page.goto('/platform/refunds');

  const queue = page.getByRole('grid', { name: 'Refunds to send' });
  const row = queue.getByRole('row').filter({ hasText: 'eSewa' }).first();

  await expect(row.getByText(/^By /)).toBeVisible();
  await row.getByRole('button', { name: /refund actions/ }).click();
  await page.getByRole('menuitem', { name: 'Sent' }).click();

  const dialog = page.getByRole('alertdialog');

  await dialog.getByRole('textbox').fill('ESW-RF-2027-0042');
  await dialog.getByRole('button', { name: 'It’s sent' }).click();
  await expect(page.getByText('Marked sent. The buyer is emailed')).toBeVisible();
  // An empty queue shows its empty state in place of the grid.
  await expect(page.getByRole('heading', { name: 'Nothing to send' })).toBeVisible();

  await page.goto('/platform/refunds?view=done');
  await expect(page.getByText('Sent · ESW-RF-2027-0042')).toBeVisible();
});
