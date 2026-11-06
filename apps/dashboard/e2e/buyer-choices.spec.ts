import { expect, STOREFRONT, test, type Page } from './support';

const EVENT = `${STOREFRONT}/e/riverside-festival-2027`;

const more = (page: Page, name: string) => page.getByRole('button', { name: `One more ${name}` });

async function choose(page: Page, trigger: number, option: RegExp) {
  await page.locator('[data-slot="select-trigger"]').nth(trigger).click();
  await page.getByRole('option', { name: option }).click();
  await expect(page.getByRole('listbox')).toBeHidden();
}

/** Lets go of what was held, so each run leaves the seeded stock as it found it. */
async function release(page: Page) {
  await page.getByRole('button', { name: 'Change tickets' }).click();
  await expect(page).toHaveURL(EVENT);
}

test('a buyer adds extras, and answers for each item', async ({ page }) => {
  await page.goto(EVENT);

  await expect(page.getByRole('heading', { name: 'Add to your order' })).toBeHidden();
  await more(page, 'Weekend Pass').click();
  await expect(page.getByRole('heading', { name: 'Add to your order' })).toBeVisible();

  await more(page, 'Festival T-Shirt').click();
  await more(page, 'Festival T-Shirt').click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Choose T-shirt size for Festival T-Shirt.')).toBeVisible();

  await choose(page, 0, /^Small/);
  await expect(page.getByText('Choose T-shirt size for Festival T-Shirt.')).toBeHidden();
  await choose(page, 1, /^XXL/);

  await more(page, 'Weekend Parking').click();
  await page.getByRole('textbox', { name: /Vehicle registration/ }).fill('AB12 CDE');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/checkout/);

  const summary = page.getByRole('region', { name: 'Order summary' });

  await expect(summary).toContainText('T-shirt size: Small');
  await expect(summary).toContainText('T-shirt size: XXL');
  await expect(summary).toContainText('Vehicle registration: AB12 CDE');
  await expect(summary).toContainText('£27.00');
  await expect(page.getByText('How did you hear about us? (optional)')).toBeVisible();

  await release(page);
});

test('removing a ticket takes away the extras it allowed', async ({ page }) => {
  await page.goto(EVENT);
  await more(page, 'Weekend Pass').click();
  await more(page, 'Festival Hoodie').click();
  await page.getByRole('button', { name: 'One fewer Weekend Pass' }).click();

  await expect(page.getByRole('heading', { name: 'Add to your order' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Continue' })).toBeHidden();
});

test('a promo code comes off the order, and can be taken off again', async ({ page }) => {
  await page.goto(EVENT);
  await more(page, 'Weekend Pass').click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/checkout/);

  const summary = page.getByRole('region', { name: 'Order summary' });

  await expect(summary).toContainText('£122.15');
  await page.getByRole('button', { name: 'Add a promo code' }).click();
  await page.getByLabel('Promo code').fill('nope');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('That code isn’t valid for this order')).toBeVisible();

  await page.getByLabel('Promo code').fill('friends10');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(summary).toContainText('Promo code FRIENDS10');
  await expect(summary).toContainText('−£12.00');
  await expect(summary).toContainText('£109.97');

  await page.getByRole('button', { name: 'Remove FRIENDS10' }).click();
  await expect(summary).toContainText('£122.15');

  await release(page);
});
