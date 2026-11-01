// Records the two-minute walkthrough in doc 15, against the running local stack, with Stripe's
// test card. Needs `pnpm dev`. Paying needs an organisation that reached Active on Stripe, so
// set DEMO_EVENT to one of its events.
import { mkdir, rm } from 'node:fs/promises';

import { chromium } from '@playwright/test';

const STOREFRONT = 'http://localhost:3000';
const DASHBOARD = 'http://localhost:3001';
const MAILPIT = 'http://localhost:8025';
const EVENT = process.env.DEMO_EVENT ?? 'first-real-sale';
const OUTPUT = 'demo/output';
const SIZE = { width: 1280, height: 720 };
const BEAT_MS = 5_500;

const wait = (ms = BEAT_MS) => new Promise((resolve) => setTimeout(resolve, ms));

await rm(OUTPUT, { recursive: true, force: true });
await mkdir(OUTPUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: SIZE,
  recordVideo: { dir: OUTPUT, size: SIZE },
});
const page = await context.newPage();

/** The video is silent, so a caption says what each step shows. */
async function caption(text) {
  await page.evaluate((words) => {
    const id = 'demo-caption';

    // Next's development badges aren't part of the product.
    document.querySelector('nextjs-portal')?.remove();

    const box = document.getElementById(id) ?? document.createElement('div');

    box.id = id;
    box.textContent = words;
    box.style.cssText =
      'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;' +
      'background:#111;color:#fff;padding:12px 20px;border-radius:10px;max-width:80%;' +
      'font:600 20px system-ui;box-shadow:0 4px 24px #0008;text-align:center';
    document.body.append(box);
  }, text);
}

async function show(text, ms) {
  await caption(text);
  await wait(ms);
}

async function open(url, text, ms) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await show(text, ms);
}

await open(`${STOREFRONT}/e/riverside-festival-2027`, 'An event page: honest, all-in prices');
await page.mouse.wheel(0, 500);
await wait(2_500);

await open(`${STOREFRONT}/e/${EVENT}`, 'A buyer chooses a ticket, with no account needed');

const tickets = page.getByRole('region', { name: 'Tickets' });

await tickets
  .getByRole('button', { name: /^One more / })
  .first()
  .click();
await wait(1_500);
await tickets.getByRole('button', { name: 'Continue' }).click();
await page.getByRole('heading', { name: 'Your details' }).waitFor();
await show('The server holds the ticket, and quotes the total');

await page.getByLabel('First name').pressSequentially('Ada', { delay: 60 });
await page.getByLabel('Last name').pressSequentially('Byron', { delay: 60 });

const email = `demo-${String(Date.now())}@example.com`;

await page.getByLabel('Email').pressSequentially(email, { delay: 30 });
await page.getByLabel('Phone').pressSequentially('07700 900123', { delay: 30 });
await page
  .getByLabel('Address', { exact: true })
  .pressSequentially('1 Clifton Road', { delay: 30 });
await page.getByLabel('Town or city').pressSequentially('Bristol', { delay: 30 });
await page.getByLabel('Postcode').pressSequentially('BS1 5TR', { delay: 30 });
await wait(1_000);
await page.getByRole('button', { name: 'Continue to payment' }).click();

/** Stripe uses several frames with one title, so the form is found by what's in it. */
async function paymentFrame() {
  const frames = page.locator('iframe[title="Secure payment input frame"]');

  for (let attempt = 0; attempt < 60; attempt += 1) {
    for (let index = 0; index < (await frames.count()); index += 1) {
      const frame = frames.nth(index).contentFrame();

      if ((await frame.getByText('Card', { exact: true }).count()) > 0) {
        return frame;
      }
    }

    await wait(500);
  }

  throw new Error('The payment form never appeared');
}

const payment = await paymentFrame();

await payment.getByText('Card', { exact: true }).click();
await show('Stripe takes the card on the organiser’s own account', 2_500);
await payment.locator('input[name="number"]').pressSequentially('4242424242424242', { delay: 40 });
await payment.locator('input[name="expiry"]').pressSequentially('1234', { delay: 60 });
await payment.locator('input[name="cvc"]').pressSequentially('123', { delay: 60 });
await wait(1_000);
await page.getByRole('button', { name: /^Pay / }).click();
await caption('Paying with Stripe’s test card, on a real connected account');
await page.getByRole('heading', { name: "You're going!" }).waitFor({ timeout: 60_000 });
await show('Paid. Stripe’s webhook confirms it, not the browser');

await page.getByRole('link', { name: 'View your tickets' }).click();
await page.getByRole('img', { name: /^QR code/ }).waitFor({ timeout: 30_000 });
await show('A signed ticket, which a scanner can check offline', 8_000);

const search = await fetch(`${MAILPIT}/api/v1/search?query=to:${email}`);
const { messages } = await search.json();

await open(`${MAILPIT}/view/${messages[0]?.ID ?? ''}`, 'The confirmation email, from the worker');

await page.goto(`${DASHBOARD}/sign-in`);
await page.getByLabel('Email').fill('admin@ticketpulse.com');
await page.getByLabel('Password').fill('Admin@123');
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForURL(`${DASHBOARD}/`);
await open(`${DASHBOARD}/events`, 'The organiser’s side');
await page.getByRole('button', { name: 'Riverside Festival 2027', exact: true }).click();
await page.getByRole('link', { name: 'Open event' }).click();
await page.waitForURL(/\/events\/[^/]+$/);
await wait(1_500);

const overview = page.url();

await show('Sales, capacity and revenue, all from real orders', 8_000);
await page.mouse.wheel(0, 600);
await wait(2_500);
await open(`${overview}/tickets`, 'A ticket board for releases, add-ons and limits');
await open(`${overview}/orders`, 'Every order, searchable');
await page.getByRole('link', { name: /^TP-/ }).first().click();
await page.getByText('You receive', { exact: true }).waitFor();
await show('What the buyer paid, and what the organiser receives', 8_000);
await open(`${DASHBOARD}/finance`, 'Totals across every event', 3_000);
await open(`${DASHBOARD}/audit-log`, 'And a permanent record of sensitive changes', 3_000);

const video = page.video();

await context.close();
await browser.close();
console.log(await video.path());
