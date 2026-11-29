import { readFile } from 'node:fs/promises';

import type { Locator, Page } from '@playwright/test';

import { ADMIN, chooseFromMenu, expect, followLink, signIn, test } from './support';

/**
 * Paying an organiser rupees: staff check who they are (decision 464), then approve, send and
 * confirm what they ask for (decision 466). Dhun Live's check is seeded as sent again after a
 * change, and one of its payouts as waiting for it (`seed/organizer-checks.ts`, `seed/payouts.ts`),
 * so each step here needs the one before: they run in order, on one organiser.
 */
const DHUN_OWNER = { email: 'pemba@dhunlive.example' };
const ACCOUNT_NUMBER = '00101234567890';
const BANK_REFERENCE = 'NABIL-2026-118842';

/**
 * The confirmation that holds `confirm`. Toasts are alert dialogs too, so the one asking is found
 * by its own button.
 */
function confirmation(page: Page, confirm: string | RegExp): Locator {
  return page.getByRole('alertdialog').filter({ has: page.getByRole('button', { name: confirm }) });
}

/**
 * Presses a button that opens a confirmation, again until it opens, then waits for it to come to
 * rest: the button is the route's own client component, so a press before it hydrates is lost,
 * and a sheet pressed while it slides in is swiped shut (doc 11, "Traps").
 */
async function openConfirmation(
  page: Page,
  button: Locator,
  confirm: string | RegExp,
): Promise<Locator> {
  const dialog = confirmation(page, confirm);

  await expect(async () => {
    await button.click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await expect(dialog).toBeInViewport({ ratio: 1 });

  return dialog;
}

test.use({ storageState: { cookies: [], origins: [] } });
test.describe.configure({ mode: 'serial' });

test('staff read a waiting check, open its account number on purpose, and approve it', async ({
  page,
}) => {
  await signIn(page, ADMIN);
  await page.goto('/platform/checks');

  const queue = page.getByRole('grid', { name: 'Organiser checks' });

  await followLink(page, queue.getByRole('link', { name: 'Dhun Live' }));
  await expect(page.getByRole('heading', { level: 1, name: 'Pemba Lama' })).toBeVisible();
  await expect(page.getByText('••••7890')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open' })).toHaveCount(3);

  await page.getByRole('button', { name: 'Show, and log it' }).click();
  await expect(page.getByText(ACCOUNT_NUMBER)).toBeVisible();

  const approve = await openConfirmation(
    page,
    page.getByRole('button', { name: 'Approve' }),
    'Approve',
  );

  await approve.getByRole('button', { name: 'Approve' }).click();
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

  // A row's menu is the route's own client component, so a press before it hydrates is lost.
  await chooseFromMenu(page, 'Dhun Live payout actions', 'Approve');
  const approve = confirmation(page, 'Approve');

  await expect(approve).toBeInViewport({ ratio: 1 });
  await approve.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Approved. It goes in the next bank file')).toBeVisible();

  await page.goto('/platform/payouts?status=APPROVED');

  const download = page.waitForEvent('download');

  await page.getByRole('button', { name: /^Make the bank file/ }).click();

  const file = await download;

  expect(file.suggestedFilename()).toMatch(/^mela-payouts-.+\.csv$/);
  expect(await readFile(await file.path(), 'utf8')).toContain(ACCOUNT_NUMBER);
  await expect(page.getByText(/marked sent/)).toBeVisible();

  await page.goto('/platform/payouts?status=SENT');
  await chooseFromMenu(page, 'Dhun Live payout actions', 'Paid');

  const dialog = confirmation(page, 'It’s paid');

  await expect(dialog).toBeInViewport({ ratio: 1 });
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

  const dialog = await openConfirmation(
    page,
    page.getByRole('button', { name: 'Ask for a payout' }),
    /^Ask for /,
  );

  await dialog.getByRole('textbox', { name: 'Amount' }).fill('1000');
  await dialog.getByRole('button', { name: /^Ask for / }).click();
  await expect(page.getByText('Asked. Mela emails you as it moves on')).toBeVisible();

  const asked = history.getByRole('row').filter({ hasText: 'Asked for' });

  const takeBack = await openConfirmation(
    page,
    asked.getByRole('button', { name: 'Take back' }),
    'Take it back',
  );

  await takeBack.getByRole('button', { name: 'Take it back' }).click();
  await expect(page.getByText('Taken back')).toBeVisible();
  await expect(history.getByText('Cancelled')).toBeVisible();
});

test('staff record that Dhun Live paid its door fees, which settles them', async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto('/platform/door-fees');

  const owed = page.getByRole('grid', { name: 'Door fees owed' });

  const dialog = await openConfirmation(
    page,
    owed.getByRole('row').filter({ hasText: 'Dhun Live' }).getByRole('button', {
      name: 'Paid',
      exact: true,
    }),
    'Record payment',
  );

  await dialog.getByRole('textbox').fill('NABIL-2026-90001');
  await dialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(page.getByText('Recorded. Those door fees are settled')).toBeVisible();

  await page.goto('/platform/audit-log');
  await expect(page.getByText(/Recorded door fees paid by/).first()).toBeVisible();
});
