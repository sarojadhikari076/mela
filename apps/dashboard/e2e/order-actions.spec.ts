import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

import { expect, STORAGE_STATE, test, type Page } from './support';

const STOREFRONT = 'http://localhost:3000';

async function fillBuyer(page: Page, email: string) {
  await page.getByLabel('First name').fill('Ada');
  await page.getByLabel('Last name').fill('Byron');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Phone').fill('07700 900123');
  await page.getByLabel('Address', { exact: true }).fill('1 Clifton Road');
  await page.getByLabel('Town or city').fill('Bristol');
  await page.getByLabel('Postcode').fill('BS1 5TR');
}

/** A free ticket, so these run with no card and leave the seeded orders alone. */
async function buyFreeTicket(page: Page, email: string): Promise<string> {
  const buyer = await page.context().newPage();

  await buyer.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

  const tickets = buyer.getByRole('region', { name: 'Tickets' });

  await tickets.getByRole('button', { name: 'One more Free Pre-show Talk' }).click();
  await tickets.getByRole('button', { name: 'Continue' }).click();
  await fillBuyer(buyer, email);
  await buyer.getByRole('button', { name: 'Get tickets' }).click();
  await expect(buyer.getByRole('heading', { name: "You're going!" })).toBeVisible();

  const code = (
    await buyer
      .getByText(/TP-[A-Z0-9]+/)
      .first()
      .textContent()
  )?.match(/TP-[A-Z0-9]+/);

  await buyer.close();

  return code?.[0] ?? '';
}

async function openOrder(page: Page, code: string) {
  await page.goto(`/orders?q=${code}`);
  await expect(async () => {
    await page.getByRole('rowheader', { name: code }).click();
    await expect(page.getByRole('dialog', { name: `Order ${code}` })).toBeVisible({
      timeout: 2000,
    });
  }).toPass({ timeout: 20_000 });

  return page.getByRole('group', { name: 'Order actions' });
}

async function mailTo(email: string): Promise<{ ID: string; Subject: string }[]> {
  const response = await fetch(`http://localhost:8025/api/v1/search?query=to:${email}`);
  const { messages } = (await response.json()) as { messages: { ID: string; Subject: string }[] };

  return messages;
}

test.describe('order actions', () => {
  test.use({ storageState: STORAGE_STATE });

  test('edit, resend, download and cancel from the top of the drawer', async ({ page }) => {
    test.setTimeout(90_000);

    const email = `actions-${randomUUID().slice(0, 8)}@example.com`;
    const code = await buyFreeTicket(page, email);
    const actions = await openOrder(page, code);

    await expect(actions.getByRole('button', { name: 'Refund' })).toHaveCount(0);

    await actions.getByRole('button', { name: 'Edit buyer' }).click();
    await page.getByRole('textbox', { name: 'Last name' }).fill('Lovelace');
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByText('Ada Lovelace')).toBeVisible();

    const download = page.waitForEvent('download');

    await actions.getByRole('button', { name: 'Download tickets' }).click();

    const file = await (await download).path();

    expect((await readFile(file)).subarray(0, 5).toString()).toBe('%PDF-');

    await expect.poll(async () => (await mailTo(email)).length, { timeout: 15_000 }).toBe(1);
    await actions.getByRole('button', { name: 'Resend email' }).click();
    await expect.poll(async () => (await mailTo(email)).length, { timeout: 15_000 }).toBe(2);

    await actions.getByRole('button', { name: 'Cancel order' }).click();

    const dialog = page.getByRole('alertdialog');

    await dialog.getByText('Sell these places again').click();
    await dialog.getByRole('button', { name: 'Cancel order' }).click();

    await expect(page.getByText('(void)')).toBeVisible();
    await expect(actions.getByRole('button', { name: 'Cancel order' })).toHaveCount(0);
    await expect(actions.getByRole('button', { name: 'Resend email' })).toHaveCount(0);
    await expect
      .poll(
        async () => (await mailTo(email)).some(({ Subject }) => Subject.includes('was cancelled')),
        { timeout: 15_000 },
      )
      .toBe(true);
  });

  test('each change reaches the audit log', async ({ page }) => {
    await page.goto('/audit-log?category=ORDERS');

    await expect(page.getByText(/Cancelled order TP-/).first()).toBeVisible();
    await expect(page.getByText(/Downloaded the tickets for TP-/).first()).toBeVisible();
  });
});
