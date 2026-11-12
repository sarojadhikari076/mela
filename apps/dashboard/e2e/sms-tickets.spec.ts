import type { Page } from '@playwright/test';

import { addOne, expect, MAILPIT_API, STOREFRONT, test } from './support';

/**
 * Tickets by SMS (decisions 448, 453 and 455). Any order with something to pay can have its
 * tickets texted, for a fee the buyer pays, once the buyer proves the number with a texted code; a
 * free order is email only. A number proved at checkout finds its orders again by SMS.
 *
 * Without a gateway, an SMS reaches Mailpit as an email to `<number>@sms.localhost`, so this reads
 * the texts there. Mailpit is shared between runs (doc 20), so a new number is used each time, and
 * the seeded one's old texts are cleared first. A browser test can't pay with a wallet, so the
 * paid order is checked up to its total.
 */
type Mailbox = { messages: { ID: string }[] };
type Message = { Text: string };

async function textsTo(page: Page, address: string): Promise<string[]> {
  const box = (await page.request
    .get(`${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${address}"`)}`)
    .then((response) => response.json())) as Mailbox;

  return Promise.all(
    box.messages.map(async ({ ID }) => {
      const message = (await page.request
        .get(`${MAILPIT_API}/message/${ID}`)
        .then((response) => response.json())) as Message;

      return message.Text.trim();
    }),
  );
}

/** Waits for a text to this address that `pattern` matches, and returns its first group. */
async function readText(page: Page, address: string, pattern: RegExp): Promise<string> {
  let found = '';

  await expect(async () => {
    const match = (await textsTo(page, address))
      .map((text) => pattern.exec(text))
      .find((result) => result !== null);

    if (!match?.[1]) {
      throw new Error(`No SMS to ${address} matching ${String(pattern)} yet`);
    }

    found = match[1];
  }).toPass({ timeout: 20_000 });

  return found;
}

/** Clears what earlier runs texted this address, so a code read next is this run's. */
async function clearTexts(page: Page, address: string): Promise<void> {
  await page.request.delete(`${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${address}"`)}`);
}

async function startCheckout(page: Page, ticket: string) {
  await page.goto(`${STOREFRONT}/e/dhun-nights-kathmandu-2027`);

  const tickets = page.getByRole('region', { name: 'Tickets' });

  await addOne(tickets, ticket);
  await tickets.getByRole('button', { name: 'Continue' }).click();
}

test('a buyer adds SMS to a paid order, proves the number, and sees the fee', async ({ page }) => {
  const number = `980${String(Date.now()).slice(-7)}`;

  await startCheckout(page, 'General entry');
  await page.getByLabel('First name').fill('Sita');
  await page.getByLabel('Last name').fill('Gurung');
  // A rupee event's phone field starts in Nepal, where the fee is the home one.
  await page.getByLabel('Phone').fill(number);
  await page.getByText('Send my tickets to this number by SMS, for Rs 10').click();
  await page.getByRole('button', { name: 'Text me a code' }).click();

  const code = await readText(page, `977${number}@sms.localhost`, /^(\d{6}) is your Mela code/);

  await page.getByLabel('Code from the SMS').fill(code);
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(
    page.getByText('Number checked. Your tickets will come by SMS, for Rs 10.'),
  ).toBeVisible();

  // The email is optional now; the address is Nepal's, so no postcode (decision 450).
  await page.getByLabel('Address', { exact: true }).fill('Jhamsikhel Road');
  await page.getByLabel('Town or city').fill('Lalitpur');
  await page.getByRole('button', { name: 'Continue' }).click();

  const summary = page.getByRole('region', { name: 'Order summary' });

  await expect(summary.getByText('SMS delivery')).toBeVisible();
  await expect(summary.getByText('Rs 10.00', { exact: true })).toBeVisible();
});

test('a free order is email only', async ({ page }) => {
  await startCheckout(page, 'Student entry');

  await expect(page.getByLabel('Phone')).toBeVisible();
  await expect(page.getByText(/Send my tickets to this number by SMS/)).toHaveCount(0);
});

test('the wrong code does not prove the number', async ({ page }) => {
  const number = `984${String(Date.now()).slice(-7)}`;

  await startCheckout(page, 'General entry');
  await page.getByLabel('Phone').fill(number);
  await page.getByText(/Send my tickets to this number by SMS/).click();
  await page.getByRole('button', { name: 'Text me a code' }).click();

  const code = await readText(page, `977${number}@sms.localhost`, /^(\d{6}) /);

  await page.getByLabel('Code from the SMS').fill(code === '000000' ? '111111' : '000000');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText(/That code didn.t work/)).toBeVisible();
});

test('a buyer finds their tickets with the number they proved', async ({ page }) => {
  // The seeded order that went by SMS, whose buyer gave no email (`seed/sms.ts`).
  const inbox = '9779812345678@sms.localhost';

  await clearTexts(page, inbox);
  await page.goto(`${STOREFRONT}/find-tickets`);
  await page.getByRole('button', { name: 'Mobile' }).click();
  // Typed with its country code, so the country beside it doesn't matter.
  await page.getByLabel('Mobile number').fill('+977 9812345678');
  await page.getByRole('button', { name: 'Text me a code' }).click();
  await expect(page.getByText(/a code is on its way by SMS/)).toBeVisible();

  const code = await readText(page, inbox, /^(\d{6}) is your Mela code to find your tickets/);

  await page.getByLabel('Code').fill(code);
  await page.getByRole('button', { name: 'Show my tickets' }).click();
  await expect(page.getByRole('heading', { name: 'Your orders' })).toBeVisible();
  await expect(page.getByText('Dhun Nights: Kathmandu')).toBeVisible();
});
