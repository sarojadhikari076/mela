import { readFile } from 'node:fs/promises';

import { ADMIN, expect, signIn, test } from './support';

/**
 * Paying an organiser rupees: staff check who they are (decision 464), then approve, send and
 * confirm what they ask for (decision 466). Dhun Live's check is seeded as sent again after a
 * change, and one of its payouts as waiting for it (`seed/organizer-checks.ts`, `seed/payouts.ts`),
 * so each step here needs the one before: they run in order, on one organiser.
 */
const DHUN_OWNER = { email: 'pemba@dhunlive.example', password: ADMIN.password };
const ACCOUNT_NUMBER = '00101234567890';
const BANK_REFERENCE = 'NABIL-2026-118842';

test.use({ storageState: { cookies: [], origins: [] } });
test.describe.configure({ mode: 'serial' });

test('staff read a waiting check, open its account number on purpose, and approve it', async ({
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
  await expect(page.getByText(ACCOUNT_NUMBER)).toBeVisible();

  await page.getByRole('button', { name: 'Approve' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Approved. The organiser can be paid')).toBeVisible();

  await page.goto('/platform/audit-log');
  await expect(page.getByText(/Opened the bank account number of/).first()).toBeVisible();
});

test('staff approve a payout, make the bank file, and mark it paid with its reference', async ({
  page,
}) => {
  await signIn(page, ADMIN);
  await page.goto('/platform/payouts');

  const queue = page.getByRole('grid', { name: 'Payouts' });
  const dhun = queue.getByRole('row').filter({ hasText: 'Dhun Live' });

  await dhun.getByRole('button', { name: /payout actions/ }).click();
  await page.getByRole('menuitem', { name: 'Approve' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Approved. It goes in the next bank file')).toBeVisible();

  await page.goto('/platform/payouts?status=APPROVED');

  const download = page.waitForEvent('download');

  await page.getByRole('button', { name: /^Make the bank file/ }).click();

  const file = await download;

  expect(file.suggestedFilename()).toMatch(/^mela-payouts-.+\.csv$/);
  expect(await readFile(await file.path(), 'utf8')).toContain(ACCOUNT_NUMBER);
  await expect(page.getByText(/marked sent/)).toBeVisible();

  await page.goto('/platform/payouts?status=SENT');
  await dhun.getByRole('button', { name: /payout actions/ }).click();
  await page.getByRole('menuitem', { name: 'Paid', exact: true }).click();

  const dialog = page.getByRole('alertdialog');

  await dialog.getByRole('textbox').fill(BANK_REFERENCE);
  await dialog.getByRole('button', { name: 'It’s paid' }).click();
  await expect(page.getByText('Marked paid')).toBeVisible();

  await page.goto('/platform/payouts?status=PAID');
  await expect(queue.getByText(`Paid · ${BANK_REFERENCE}`)).toBeVisible();
});

test('the owner sees it paid, asks for part of what is left, and takes it back', async ({
  page,
}) => {
  await signIn(page, DHUN_OWNER);
  await page.goto('/payouts');

  const history = page.getByRole('grid', { name: 'Payouts to your bank' });

  await expect(history.getByText(`Reference ${BANK_REFERENCE}`, { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Ask for a payout' }).click();

  const dialog = page.getByRole('alertdialog');

  await dialog.getByRole('textbox', { name: 'Amount' }).fill('1000');
  await dialog.getByRole('button', { name: /^Ask for / }).click();
  await expect(page.getByText('Asked. Mela emails you as it moves on')).toBeVisible();

  const asked = history.getByRole('row').filter({ hasText: 'Asked for' });

  await asked.getByRole('button', { name: 'Take back' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Take it back' }).click();
  await expect(page.getByText('Taken back')).toBeVisible();
  await expect(history.getByText('Cancelled')).toBeVisible();
});

test('staff record that Dhun Live paid its door fees, which settles them', async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto('/platform/door-fees');

  const owed = page.getByRole('grid', { name: 'Door fees owed' });

  await owed
    .getByRole('row')
    .filter({ hasText: 'Dhun Live' })
    .getByRole('button', { name: 'Paid', exact: true })
    .click();

  const dialog = page.getByRole('alertdialog');

  await dialog.getByRole('textbox').fill('NABIL-2026-90001');
  await dialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(page.getByText('Recorded. Those door fees are settled')).toBeVisible();

  await page.goto('/platform/audit-log');
  await expect(page.getByText(/Recorded door fees paid by/).first()).toBeVisible();
});
