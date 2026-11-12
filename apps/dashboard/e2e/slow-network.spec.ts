import type { Page } from '@playwright/test';

import { createEvent, DASHBOARD, expect, openEvent, STORAGE_STATE, test } from './support';

test.use({ storageState: STORAGE_STATE });

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** A phone on a poor network: every server-component response arrives after a random wait. */
async function delayServerComponents(page: Page, longestMs: number) {
  await page.route('**/*', async (route) => {
    const request = route.request();
    const isServerComponent = request.headers().rsc === '1';
    const isApi = new URL(request.url()).pathname.startsWith('/v1/');

    if (isServerComponent || isApi) {
      await pause(Math.random() * longestMs);
    }

    await route.continue();
  });
}

test('a page never reloads itself while saves and live updates overlap on a slow network', async ({
  page,
}) => {
  await createEvent(page, `E2E Slow ${String(Date.now())}`);
  await page.getByRole('link', { name: 'Tickets', exact: true }).click();
  await page.getByRole('button', { name: 'Gig or club night' }).click();
  await expect(page.getByRole('region', { name: 'Merchandise' })).toBeVisible();

  let eventPath = '';
  let firstTicketId = '';

  for (const name of ['First', 'Second']) {
    const created = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' && /\/ticket-types$/.test(response.url()),
    );

    await page.getByRole('button', { name: 'Add ticket to Tickets' }).click();

    const drawer = page.getByRole('dialog', { name: 'Add to Tickets' });

    await drawer.getByRole('textbox', { name: 'Name' }).fill(name);
    await drawer.getByLabel('Price (£)').fill('20');
    await drawer.getByLabel('Quantity').fill('100');
    await drawer.getByRole('button', { name: 'Add ticket' }).click();
    await expect(drawer).toBeHidden();

    const response = await created;

    eventPath = new URL(response.url()).pathname.replace(/\/ticket-types$/, '');
    firstTicketId ||= ((await response.json()) as { id: string }).id;
  }

  const found = await watchDocuments(page);

  await delayServerComponents(page, 2_000);
  // A phone's processor as well as its network: every task takes eight times as long, which is
  // what a loaded CI machine does to the page, and what lets a live beat land mid-save.
  await (
    await page.context().newCDPSession(page)
  ).send('Emulation.setCPUThrottlingRate', { rate: 8 });
  // The init script only runs on the next document, so it is installed by a reload first.
  await page.reload();

  const handle = page.getByRole('button', { name: 'Reorder Second' });

  // Somebody else is selling at the same time: a guest added every few hundred milliseconds is a
  // live signal for the open board, on top of the ones its own moves cause (decision 562).
  const selling = { isOn: true };
  const sales = (async () => {
    for (let guest = 0; selling.isOn; guest += 1) {
      await page.request.post(`${DASHBOARD}${eventPath}/guests`, {
        headers: { origin: DASHBOARD },
        data: {
          firstName: 'Guest',
          lastName: String(guest),
          email: '',
          note: '',
          ticketTypeId: firstTicketId,
          quantity: 1,
          sendEmail: false,
        },
      });
      await pause(350);
    }
  })();

  await handle.focus();

  // Each move saves, refreshes the page, and is heard back over the event stream, which refreshes
  // it again: the overlap that made Next fall back to a full reload.
  found.documents.length = 0;
  await handle.focus();

  for (const key of ['ArrowUp', 'ArrowDown', 'ArrowUp', 'ArrowDown', 'ArrowUp', 'ArrowDown']) {
    await page.keyboard.press(key);
    await pause(250);
  }

  // Long enough for every refresh in flight to answer.
  await pause(8_000);
  selling.isOn = false;
  await sales;

  expect(found.failures).toEqual([]);
  expect(found.navigations).toEqual([]);
  expect(found.documents).toEqual([]);
});

/** Records every new document the page loads, and the script that asked for it. */
async function watchDocuments(page: Page) {
  const found = {
    documents: [] as string[],
    navigations: [] as string[],
    failures: [] as string[],
  };

  await page.addInitScript(() => {
    const api = (window as unknown as { navigation?: EventTarget }).navigation;

    api?.addEventListener('navigate', (event) => {
      const { navigationType, destination } = event as unknown as {
        navigationType: string;
        destination: { url: string; sameDocument: boolean };
      };

      if (!destination.sameDocument) {
        // In the page, not in Node: the only way a script's stack reaches the test.
        // eslint-disable-next-line no-console
        console.log(`NAVIGATE ${navigationType} ${destination.url} ${new Error().stack ?? ''}`);
      }
    });
  });
  page.on('request', (request) => {
    if (request.isNavigationRequest()) {
      found.documents.push(request.url());
    }
  });
  page.on('console', (message) => {
    const text = message.text();

    if (text.includes('Failed to fetch RSC payload')) {
      found.failures.push(text);
    }

    if (text.startsWith('NAVIGATE')) {
      found.navigations.push(text);
    }
  });

  return found;
}

test('an open report survives notes and a resolve on a slow network without a reload', async ({
  page,
}) => {
  const summary = `E2E slow report ${String(Date.now())}`;

  await openEvent(page, 'Riverside Festival 2027');
  await page.goto(`${new URL(page.url()).pathname}/issues`);
  await page.getByRole('button', { name: 'Log an item' }).click();

  const logDrawer = page.getByRole('dialog', { name: 'Log an item or problem' });

  await logDrawer.getByLabel('Summary').fill(summary);
  await logDrawer.getByLabel('Item').fill('Black camera');
  await logDrawer.getByRole('button', { name: 'Log it' }).click();

  const drawer = page.getByRole('dialog', { name: /^Report IR-/ });

  await expect(drawer).toContainText(summary);
  await page.reload();

  const found = await watchDocuments(page);

  await page.reload();
  found.documents.length = 0;
  await delayServerComponents(page, 2_000);

  const report = page.getByRole('dialog', { name: /^Report IR-/ });
  const note = report.getByRole('textbox', { name: 'Note' });

  await expect(report).toBeVisible();

  for (const text of ['first note', 'second note', 'third note']) {
    await note.fill(text);
    await report.getByRole('button', { name: 'Add note' }).click();
    // The box empties once the note's own request has answered, however slow that was.
    await expect(note).toHaveValue('', { timeout: 30_000 });
  }

  await report.getByRole('button', { name: 'Resolve' }).click();
  await pause(8_000);

  expect(found.failures).toEqual([]);
  expect(found.navigations).toEqual([]);
  expect(found.documents).toEqual([]);
});
