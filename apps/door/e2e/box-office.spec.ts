import { expect, signIn, test } from './support';

/**
 * The box office in the door app (decisions 456 to 457). `seller@mela.com` is a café with twenty
 * General entry set aside at Dhun Nights, three already sold (`seed/box-office.ts`); door staff
 * sell from open stock, and switch between that and scanning.
 */
const SELLER = { email: 'seller@mela.com', password: 'Admin@123' };

test('a seller sells what was set aside for them, and shows the tickets to photograph', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('Email').fill(SELLER.email);
  await page.getByLabel('Password').fill(SELLER.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();
  // A Seller can't scan, so there is nothing to switch to.
  await expect(page.getByRole('tab', { name: 'Scan tickets' })).toHaveCount(0);

  await page.getByRole('button', { name: /Dhun Nights: Kathmandu/ }).click();
  // The dashboard's suite may have set aside a second ticket for them by now.
  await expect(page.getByText(/of yours left/).first()).toBeVisible();

  const more = page.getByRole('button', { name: 'One more General entry' });

  await more.click();
  await more.click();
  await page.getByText('QR or wallet', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'QR or wallet' })).toBeChecked();
  await page.getByRole('button', { name: /^Complete sale · Rs/ }).click();

  await expect(page.getByRole('heading', { name: /^Sold · ML-/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('img', { name: 'QR code for General entry' })).toHaveCount(2);
  await expect(page.getByText(/by QR or wallet$/)).toBeVisible();

  await page.getByRole('button', { name: 'Next sale' }).click();
  await expect(page.getByText(/You’ve sold 5 tickets/)).toBeVisible();
});

test('door staff switch from scanning to selling, and sell from open stock', async ({ page }) => {
  await signIn(page);
  // Scanning and selling are the bottom bar's two tabs, as in the scanner.
  await expect(page.getByRole('tab', { name: 'Scan tickets' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.getByRole('tab', { name: 'Sell tickets' }).click();
  await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();
  await page.getByRole('button', { name: /Riverside Festival 2027/ }).click();
  // The seed's Early Bird is sold out, and shows "0 left" with nothing to add.
  await expect(page.getByRole('button', { name: 'One more Early Bird Weekend' })).toBeDisabled();
  await page.getByRole('button', { name: 'One more Weekend Pass' }).click();
  // Cash is the default, so the button says what to collect.
  await page.getByRole('button', { name: /^Take £[\d.,]+ cash$/ }).click();

  await expect(page.getByRole('heading', { name: /^Sold · ML-/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/in cash$/)).toBeVisible();
});
