import type { Page } from '@playwright/test';

import { addOne, expect, MAILPIT_API, STOREFRONT, test } from './support';

/**
 * Tickets by SMS (decisions 447 and 448). The seeded Kathmandu event sends tickets by SMS as well
 * as email, and its free student ticket needs no wallet, so a buyer can go all the way: prove a
 * Nepali mobile with a texted code, leave the email out, and open the tickets from the SMS.
 *
 * Without Sparrow, an SMS reaches Mailpit as an email to `<number>@sms.localhost`, so this reads
 * both texts there. Mailpit is shared between runs (doc 20), so the number is new each time.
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

test('a buyer gets free tickets by SMS, with no email', async ({ page }) => {
  const number = `98${String(Date.now()).slice(-8)}`;
  const inbox = `977${number}@sms.localhost`;

  await page.goto(`${STOREFRONT}/e/dhun-nights-kathmandu-2027`);

  const tickets = page.getByRole('region', { name: 'Tickets' });

  await addOne(tickets, 'Student entry');
  await tickets.getByRole('button', { name: 'Continue' }).click();

  await page.getByLabel('First name').fill('Sita');
  await page.getByLabel('Last name').fill('Gurung');
  await page.getByLabel('Phone').fill(number);
  await page.getByText('Send my tickets to this number by SMS').click();
  await page.getByRole('button', { name: 'Text me a code' }).click();

  const code = await readText(page, inbox, /^(\d{6}) is your Mela code/);

  await page.getByLabel('Code from the SMS').fill(code);
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('Number checked. Your tickets will come by SMS.')).toBeVisible();

  // Nepal, so no postcode is asked for (decision 450), and no email: the SMS is enough.
  await page.getByLabel('Address', { exact: true }).fill('Jhamsikhel Road');
  await page.getByLabel('Town or city').fill('Lalitpur');
  await page.getByRole('button', { name: 'Get tickets' }).click();
  await expect(page.getByRole('heading', { name: "You're going!" })).toBeVisible();

  const link = await readText(page, inbox, /Show at the door: (\S+#[\w-]{16})$/);

  await page.goto(link.startsWith('http') ? link : `https://${link}`);
  await expect(page.getByRole('img', { name: 'QR code for Student entry' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('link', { name: 'Send to WhatsApp' })).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\/\?text=/,
  );
});

test('the wrong code does not prove the number', async ({ page }) => {
  const number = `97${String(Date.now()).slice(-8)}`;

  await page.goto(`${STOREFRONT}/e/dhun-nights-kathmandu-2027`);

  const tickets = page.getByRole('region', { name: 'Tickets' });

  await addOne(tickets, 'Student entry');
  await tickets.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Phone').fill(number);
  await page.getByText('Send my tickets to this number by SMS').click();
  await page.getByRole('button', { name: 'Text me a code' }).click();

  const code = await readText(page, `977${number}@sms.localhost`, /^(\d{6}) /);

  await page.getByLabel('Code from the SMS').fill(code === '000000' ? '111111' : '000000');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText(/That code didn.t work/)).toBeVisible();
});
