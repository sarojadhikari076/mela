import { randomInt } from 'node:crypto';

import type { Locator } from '@playwright/test';

import {
  clearTexts,
  DASHBOARD,
  expect,
  FINANCE,
  followLink,
  readText,
  signIn,
  test,
  type Page,
} from './support';

/**
 * The palace demo, as the owner gives it at a visit (doc 22's P1 demo standard; doc 19, "The
 * palace demo, in five minutes"), on a phone: a manager finds a free saait slot on the calendar,
 * holds it for the family on the line, quotes it, and the family accepts the Nepali link with the
 * code texted to them; the cashier records and sees the advance, the family opens the Nepali
 * receipt, and the booking is confirmed. It is the pitch, so it must never break: it looks ahead
 * month by month for a saait day still free, whatever day it runs.
 */
test.use({
  storageState: { cookies: [], origins: [] },
  viewport: { width: 375, height: 812 },
});

const MANAGER = { email: 'manager@mela.com', password: 'Admin@123' };
/** Months to look ahead for a free saait day: Poush 2083 has none, Magh several. */
const MONTHS_AHEAD = 4;

async function atUtsav(page: Page, account: typeof MANAGER) {
  await signIn(page, account);

  const response = await page.request.post(`${DASHBOARD}/v1/auth/organization/set-active`, {
    headers: { Origin: DASHBOARD },
    data: { organizationSlug: 'utsav-party-palace' },
  });

  expect(response.ok()).toBe(true);
}

/** Saait days only, on the month showing; the switch is the calendar's own client component. */
async function saaitOnly(page: Page) {
  const toggle = page.getByRole('switch', { name: 'Saait days only' });

  await expect(async () => {
    if (!(await toggle.isChecked())) {
      await page.getByText('Saait days only', { exact: true }).click();
    }

    await expect(toggle).toBeChecked({ timeout: 1_000 });
  }).toPass();
}

type Family = { name: string; mobile: string };

/**
 * Tries to hold one free slot for the family from the day under the strip; true once held. A
 * slot another test takes between the look and the hold is refused by the database, and the
 * sheet says so.
 */
async function tryHold(page: Page, hold: Locator, family: Family): Promise<boolean> {
  await hold.click();

  const sheet = page.getByRole('dialog');

  await expect(sheet).toBeVisible();
  await sheet.getByLabel('Family name').fill(family.name);
  await sheet.getByLabel('Mobile').fill(family.mobile);
  await sheet.getByLabel('Guests, roughly').fill('300');
  await sheet.getByRole('button', { name: 'Log and hold' }).click();

  const taken = sheet.getByText('That hall is already taken for that shift');
  // Today's shift that has begun in Nepal is offered but refused, so a run in the afternoon tries
  // the next slot rather than wait on it.
  const passed = sheet.getByText('That date has already passed');

  await expect(async () => {
    expect(
      (await sheet.isHidden()) || (await taken.isVisible()) || (await passed.isVisible()),
    ).toBe(true);
  }).toPass();

  if (await sheet.isHidden()) {
    return true;
  }

  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  return false;
}

/**
 * Holds the first free slot on a saait day still to come for the family, looking a month further
 * each time the month has none. On a phone the strip lists the month's saait days, and the day
 * chosen shows its halls under it: a past day offers no Hold (decision 820).
 */
async function holdFreeSaaitSlot(page: Page, family: Family) {
  const tried = new Set<string>();

  for (let month = 0; month < MONTHS_AHEAD; month += 1) {
    await saaitOnly(page);

    const days = page.getByRole('radiogroup', { name: /^Days of / }).getByRole('radio');

    for (let index = 0; index < (await days.count()); index += 1) {
      await days.nth(index).click();
      await expect(days.nth(index)).toBeChecked();

      const holds = page.getByRole('button', {
        name: /^Hold (Shubha|Mangal) Hall, (Morning|Evening)$/,
      });

      for (let slot = 0; slot < (await holds.count()); slot += 1) {
        const name = `${String(index)} ${(await holds.nth(slot).getAttribute('aria-label')) ?? ''}`;

        if (tried.has(name)) {
          continue;
        }

        tried.add(name);

        if (await tryHold(page, holds.nth(slot), family)) {
          return;
        }
      }
    }

    await page.getByRole('link', { name: 'Next month' }).click();
    await expect(page).toHaveURL(/month=/);
  }

  throw new Error(`No free saait slot to hold in the next ${String(MONTHS_AHEAD)} months`);
}

/** The amount after "Advance to confirm:", as digits a payment field takes. */
async function advanceOn(page: Page): Promise<string> {
  const text = (await page.getByText(/^Advance to confirm:/).textContent()) ?? '';

  return text.replace(/^Advance to confirm:\s*/, '').replace(/[^\d.]/g, '');
}

test('the palace demo: a saait slot held, quoted, accepted, paid and confirmed on a phone', async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);

  // A Nepal Telecom mobile, a prefix Mela can text, of its own for each run.
  const mobile = `984${String(randomInt(1_000_000, 9_999_999))}`;
  const inbox = `977${mobile}@sms.localhost`;
  const family = `Rana family ${mobile.slice(-4)}`;

  // The manager, on the calendar: is a saait date free? Hold it for the family on the phone.
  await atUtsav(page, MANAGER);
  await page.goto('/venue/calendar');

  await holdFreeSaaitSlot(page, { name: family, mobile });

  // The quote, from the card, and the family's Nepali link. Searched, so the family is on the
  // first page however many bookings other files add, and followed by `followLink`, because a
  // grid's link pressed before it has hydrated goes nowhere.
  await page.goto(`/venue/bookings?q=${encodeURIComponent(family)}`);
  await followLink(page, page.getByRole('link', { name: family, exact: true }).first());
  await expect(page.getByRole('heading', { level: 1, name: family })).toBeVisible();

  const bookingPage = page.url();

  await expect(async () => {
    await page.getByRole('button', { name: 'Make a quote' }).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await page.getByRole('dialog').getByRole('button', { name: 'Make a quote' }).click();
  await expect(page.getByText('Quote made')).toBeVisible();

  const shared = decodeURIComponent(
    (await page.getByRole('link', { name: 'WhatsApp' }).first().getAttribute('href')) ?? '',
  );
  const quoteLink = /https?:\/\/\S+\/ne\/q\/\S+#[\w-]+/.exec(shared)?.[0] ?? '';

  // The family, on their phone, accepts with the code texted to them.
  await clearTexts(page, inbox);
  await page.goto(quoteLink);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(family);
  await expect(async () => {
    await page.getByRole('button', { name: 'यो कोटेसन स्वीकार गर्नुहोस्' }).click();
    await expect(page.getByLabel('SMS को कोड')).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await page
    .getByLabel('SMS को कोड')
    .fill(await readText(page, inbox, /^(\d{6}) is your Mela code to accept/));
  await page.getByRole('button', { name: 'स्वीकार गर्नुहोस्', exact: true }).click();
  await expect(page.getByText('तपाईंले यो कोटेसन स्वीकार गर्नुभयो')).toBeVisible();

  await page.goto(bookingPage);

  const advance = await advanceOn(page);

  // The cashier records the advance, and has seen it arrive.
  const cashier = await (
    await browser.newContext({ viewport: { width: 375, height: 812 } })
  ).newPage();

  await atUtsav(cashier, FINANCE);
  await cashier.goto(bookingPage);
  await expect(async () => {
    await cashier.getByRole('button', { name: 'Record a payment' }).click();
    await expect(cashier.getByRole('dialog')).toBeVisible({ timeout: 1_000 });
  }).toPass();

  const payment = cashier.getByRole('dialog');

  await payment.getByLabel(/^Amount/).fill(advance);
  await payment.getByText('I have seen this money arrive', { exact: true }).click();
  await payment.getByRole('button', { name: 'Record it' }).click();
  await expect(payment).toBeHidden();
  await expect(cashier.getByText(/^Receipt \d{4}\/\d{2}-\d{4}$/)).toBeVisible();

  // The family's receipt, in Nepali, from the link the cashier sends from the receipt's menu.
  await expect(async () => {
    await cashier.getByRole('button', { name: 'Share receipt' }).first().click();
    await expect(cashier.getByRole('menuitem', { name: 'WhatsApp' })).toBeVisible({
      timeout: 1_000,
    });
  }).toPass();

  const receiptShare = decodeURIComponent(
    (await cashier.getByRole('menuitem', { name: 'WhatsApp' }).getAttribute('href')) ?? '',
  );

  await cashier.keyboard.press('Escape');
  const receiptLink = /https?:\/\/\S+\/receipts\/\S+#[\w-]+/.exec(receiptShare)?.[0] ?? '';

  await cashier.goto(receiptLink);
  await expect(cashier.getByRole('heading', { level: 1 })).toContainText('रसिद');
  await expect(cashier.getByText(/रुपैयाँ.*मात्र$/)).toBeVisible();

  // And the booking is confirmed.
  await page.reload();
  await expect(page.getByText('Confirmed', { exact: true }).first()).toBeVisible();
});
