import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

import {
  addOne,
  API,
  confirmAge,
  DASHBOARD,
  expect,
  MAILPIT_API,
  SEEDED_ORGANIZATION,
  STORAGE_STATE,
  STOREFRONT,
  test,
  type Page,
} from './support';

async function fillBuyer(page: Page, email: string) {
  await page.getByLabel('First name').fill('Ada');
  await page.getByLabel('Last name').fill('Byron');
  await page.getByLabel('Email', { exact: true }).fill(email);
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

  await addOne(tickets, 'Free Pre-show Talk');
  await tickets.getByRole('button', { name: 'Continue' }).click();
  await fillBuyer(buyer, email);
  await confirmAge(buyer);
  await buyer.getByRole('button', { name: 'Get tickets' }).click();
  await expect(buyer.getByRole('heading', { name: "You're going!" })).toBeVisible();

  const code = (
    await buyer
      .getByText(/ME-[A-Z0-9]+/)
      .first()
      .textContent()
  )?.match(/ME-[A-Z0-9]+/);

  await buyer.close();

  return code?.[0] ?? '';
}

async function openOrder(page: Page, code: string) {
  await page.goto(`/orders?q=${code}`);

  const drawer = page.getByRole('dialog', { name: `Order ${code}` });

  // The row is pressed again only while the drawer is still shut. A first press can be lost to
  // hydration, but on CI's runners the drawer can also take longer than one attempt to open, and
  // pressing again then hit its backdrop and closed it: it ended open, 20s too late.
  await expect(async () => {
    if (!(await drawer.isVisible())) {
      await page.getByRole('rowheader', { name: code }).click({ timeout: 2_000 });
    }

    await expect(drawer).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 30_000 });

  return page.getByRole('group', { name: 'Order actions' });
}

async function mailTo(email: string): Promise<{ ID: string; Subject: string }[]> {
  const response = await fetch(`${MAILPIT_API}/search?query=to:${email}`);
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

    /**
     * The occasional actions, editing a buyer and cancelling, live behind "More order actions"
     * (decision 395); refunding, resending and downloading stay in the open. The menu closes on
     * each choice, so it is opened again for each one.
     */
    const more = async (name: string) => {
      await actions.getByRole('button', { name: 'More order actions' }).click();
      await page.getByRole('menuitem', { name }).click();
    };

    await more('Edit buyer');
    await page.getByRole('textbox', { name: 'Last name' }).fill('Lovelace');
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByRole('dialog').getByText('Ada Lovelace').first()).toBeVisible();

    const download = page.waitForEvent('download');

    // In the row, not the menu: on a free order a menu holding only this is not worth a button.
    await actions.getByRole('button', { name: 'Download' }).click();

    const file = await (await download).path();

    expect((await readFile(file)).subarray(0, 5).toString()).toBe('%PDF-');

    await expect.poll(async () => (await mailTo(email)).length, { timeout: 15_000 }).toBe(1);
    await actions.getByRole('button', { name: 'Resend email' }).click();
    await expect.poll(async () => (await mailTo(email)).length, { timeout: 15_000 }).toBe(2);

    await more('Cancel order');

    const dialog = page.getByRole('alertdialog');

    await dialog.getByText('Sell these places again').click();
    await dialog.getByRole('button', { name: 'Cancel order' }).click();

    await expect(page.getByText('(void)')).toBeVisible();
    await actions.getByRole('button', { name: 'More order actions' }).click();
    await expect(page.getByRole('menuitem', { name: 'Cancel order' })).toHaveCount(0);
    await page.keyboard.press('Escape');

    const timeline = page.getByRole('list', { name: 'Order timeline' });

    await expect(timeline.getByText('Order cancelled')).toBeVisible();
    await expect(timeline.getByText('Downloaded the tickets')).toBeVisible();
    await expect(timeline.getByText('Asked to send the tickets again')).toBeVisible();
    await expect(timeline.getByText('Order placed, free')).toBeVisible();
    await expect(actions.getByRole('button', { name: 'Resend email' })).toHaveCount(0);
    await expect
      .poll(
        async () => (await mailTo(email)).some(({ Subject }) => Subject.includes('was cancelled')),
        { timeout: 15_000 },
      )
      .toBe(true);
  });

  test('a buyer sends a friend their ticket, and an organiser can change who holds it', async ({
    page,
  }) => {
    const buyerEmail = `attendee-buyer-${randomUUID().slice(0, 8)}@example.com`;
    const friendEmail = `friend-${randomUUID().slice(0, 8)}@example.com`;
    const laterEmail = `later-${randomUUID().slice(0, 8)}@example.com`;
    const buyer = await page.context().newPage();

    await buyer.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

    const tickets = buyer.getByRole('region', { name: 'Tickets' });

    await addOne(tickets, 'Free Pre-show Talk');
    await tickets.getByRole('button', { name: 'Continue' }).click();
    await fillBuyer(buyer, buyerEmail);
    await buyer.getByRole('button', { name: 'This ticket is for someone else' }).click();

    const place = buyer.getByRole('group', { name: 'Free Pre-show Talk' });

    await place.getByText('Email this ticket to them').click();
    await confirmAge(buyer);
    await buyer.getByRole('button', { name: 'Get tickets' }).click();
    await expect(place.getByText('Add their email to send them this ticket')).toBeVisible();

    await place.getByLabel('Their name').fill('Grace Hopper');
    await place.getByLabel('Their email').fill(friendEmail);
    await confirmAge(buyer);
    await buyer.getByRole('button', { name: 'Get tickets' }).click();
    await expect(buyer.getByRole('heading', { name: "You're going!" })).toBeVisible();

    const code = (
      await buyer
        .getByText(/ME-[A-Z0-9]+/)
        .first()
        .textContent()
    )?.match(/ME-[A-Z0-9]+/)?.[0];

    await buyer.close();
    await expect
      .poll(async () => (await mailTo(friendEmail)).map(({ Subject }) => Subject), {
        timeout: 15_000,
      })
      .toEqual(['Ada Byron sent you a ticket for Moonlight Jazz Night']);

    await openOrder(page, code ?? '');

    const timeline = page.getByRole('list', { name: 'Order timeline' });

    await expect(page.getByText(`Grace Hopper, ${friendEmail}, emailed`)).toBeVisible();
    await expect(timeline.getByText('Ticket emailed to its holder')).toBeVisible();

    await page.getByRole('button', { name: /Edit the holder of ticket/ }).click();
    await page.getByLabel('Name').fill('Katherine Johnson');
    await page.getByLabel('Email', { exact: true }).fill(laterEmail);
    await page.getByRole('button', { name: 'Save and email ticket' }).click();

    await expect(page.getByText(`Katherine Johnson, ${laterEmail}`)).toBeVisible();
    await expect.poll(async () => (await mailTo(laterEmail)).length, { timeout: 15_000 }).toBe(1);
  });

  test('a buyer finds their tickets with a code, and a wrong code gets nowhere', async ({
    page,
  }) => {
    const email = `find-${randomUUID().slice(0, 8)}@example.com`;
    const code = await buyFreeTicket(page, email);
    const finder = await page.context().newPage();

    await expect.poll(async () => (await mailTo(email)).length, { timeout: 15_000 }).toBe(1);

    await finder.goto(`${STOREFRONT}/find-tickets`);

    // The form is the route's own client component, so an address typed before it hydrates is
    // cleared as it does (see `untilHydrated`), and the empty form refuses without sending. Typed
    // and sent again until the next step shows, which a refused form never reaches.
    await expect(async () => {
      await finder.getByLabel('Email', { exact: true }).fill(email);
      await finder.getByRole('button', { name: 'Email me a code' }).click();
      await expect(finder.getByText(`If ${email} has bought tickets`)).toBeVisible({
        timeout: 2_000,
      });
    }).toPass();

    await expect.poll(async () => (await mailTo(email)).length, { timeout: 15_000 }).toBe(2);

    const found = (await mailTo(email)).find(({ Subject }) => Subject.endsWith('Mela code'));

    await finder.getByLabel('Code').fill('AAAAAA');
    await finder.getByRole('button', { name: 'Show my tickets' }).click();
    await expect(finder.getByText('That code didn’t work')).toBeVisible();

    await finder.getByLabel('Code').fill(found?.Subject.slice(0, 6) ?? '');
    await finder.getByRole('button', { name: 'Show my tickets' }).click();
    await finder.getByRole('link', { name: new RegExp(code) }).click();
    await expect(finder).toHaveURL(new RegExp(`/orders/${code}#`));
    await expect(
      finder.getByRole('heading', { name: /Moonlight Jazz Night/ }).first(),
    ).toBeVisible();
    await finder.close();
  });

  test('each change reaches the audit log', async ({ page }) => {
    await page.goto('/audit-log?category=ORDERS');

    await expect(page.getByText(/Cancelled order ME-/).first()).toBeVisible();
    await expect(page.getByText(/Downloaded the tickets for ME-/).first()).toBeVisible();
  });

  test('a cancelled event is refunded from its page, once someone chooses to', async ({ page }) => {
    test.setTimeout(60_000);

    const name = `E2E Bulk ${String(Date.now())}`;
    const { request } = page;
    const headers = { Origin: DASHBOARD };
    const memberships = (await (await request.get(`${API}/organizations`)).json()) as {
      items: { id: string; slug: string }[];
    };
    const org = memberships.items.find(({ slug }) => slug === SEEDED_ORGANIZATION.slug)?.id ?? '';
    const base = `${API}/organizations/${org}`;
    const send = async <T>(path: string, data: object, version?: number) => {
      const response = await request.post(`${base}${path}`, {
        data,
        headers: { ...headers, ...(version && { 'If-Match': String(version) }) },
      });

      expect(response.ok()).toBe(true);

      return (await response.json()) as T;
    };
    const event = await send<{ id: string; slug: string; version: number }>('/events', {
      name,
      description: 'A free event, so no card is needed.',
      venueName: 'Riverside Park',
      venueAddress: '1 River Road',
      city: 'Bristol',
      timezone: 'Europe/London',
      refundPolicy: 'UP_TO_7_DAYS',
      startsAt: '2031-07-02T15:00:00.000Z',
      endsAt: '2031-07-04T22:00:00.000Z',
    });
    const category = await send<{ id: string }>(`/events/${event.id}/ticket-categories`, {
      name: 'General',
      description: '',
    });

    await send(`/events/${event.id}/ticket-types`, {
      categoryId: category.id,
      name: 'Free Pass',
      description: '',
      itemType: 'ADMISSION',
      saleMode: 'STANDALONE',
      visibility: 'PUBLIC',
      kind: 'FREE',
      priceMinor: 0,
      currency: 'GBP',
      ownCapacity: 10,
      poolIds: [],
      salesStartsAt: null,
      salesEndsAt: null,
      validFrom: null,
      validUntil: null,
      releaseAfterId: null,
      minPerOrder: 1,
      maxPerOrder: 4,
      maxPerParent: null,
      minimumAge: null,
      parentIds: [],
      optionGroupIds: [],
      imageId: null,
    });

    const version = async () =>
      (
        (await (await request.get(`${base}/events/${event.id}`)).json()) as {
          version: number;
        }
      ).version;

    await send(`/events/${event.id}/publish`, {}, await version());

    const buyer = await page.context().newPage();

    await buyer.goto(`${STOREFRONT}/e/${event.slug}`);

    const tickets = buyer.getByRole('region', { name: 'Tickets' });

    await addOne(tickets, 'Free Pass');
    await tickets.getByRole('button', { name: 'Continue' }).click();
    await fillBuyer(buyer, `bulk-${randomUUID().slice(0, 8)}@example.com`);
    await confirmAge(buyer);
    await buyer.getByRole('button', { name: 'Get tickets' }).click();
    await expect(buyer.getByRole('heading', { name: "You're going!" })).toBeVisible();
    await buyer.close();

    await send(`/events/${event.id}/cancel`, {}, await version());

    await page.goto(`/events/${event.id}`);
    await expect(page.getByText('1 order still owed')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Refund everyone' }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: /^Refund / })
      .click();

    await expect(page.getByRole('heading', { name: 'Refunds for this event' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download report' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Refund everyone' })).toBeHidden();
    await expect
      .poll(
        async () => {
          const run = await request.get(`${base}/events/${event.id}/refund-run`);

          return ((await run.json()) as { status: string; remainingOrders: number })
            .remainingOrders;
        },
        { timeout: 20_000 },
      )
      .toBe(0);
  });
});
