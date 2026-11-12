import { ADMIN, expect, signIn, test } from './support';

/**
 * Organiser identity checks (decision 464). Dhun Live's check is seeded as sent, with three
 * documents (`seed/organizer-checks.ts`), so the console has one waiting.
 */
test.use({ storageState: { cookies: [], origins: [] } });

test('staff read a waiting check, open its account number on purpose, and send it back', async ({
  page,
}) => {
  await signIn(page, ADMIN);
  await page.goto('/platform/checks');

  const queue = page.getByRole('grid', { name: 'Organiser checks' });

  await queue.getByRole('link', { name: 'Dhun Live' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Pemba Lama' })).toBeVisible();
  await expect(page.getByText('••••7890')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open' })).toHaveCount(3);

  await page.getByRole('button', { name: 'Show, and log it' }).click();
  await expect(page.getByText('00101234567890')).toBeVisible();

  await page.getByRole('button', { name: 'Ask for changes' }).click();

  const dialog = page.getByRole('dialog');

  await dialog.getByRole('textbox').fill('The cheque is blurred. Send a clearer copy.');
  await dialog.getByRole('button', { name: 'Ask for changes' }).click();
  await expect(page.getByText('Sent back to the organiser')).toBeVisible();
  await expect(page.getByText('Changes asked for').first()).toBeVisible();
  await expect(page.getByText('The cheque is blurred. Send a clearer copy.')).toBeVisible();

  await page.goto('/platform/audit-log');
  await expect(page.getByText(/Opened the bank account number of/).first()).toBeVisible();
});
