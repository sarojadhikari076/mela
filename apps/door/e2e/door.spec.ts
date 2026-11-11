import { randomUUID } from 'node:crypto';

import type { Locator, Page } from '@playwright/test';

import {
  API,
  buyTicket,
  DOOR,
  DOOR_APP,
  expect,
  openMoonlight,
  resultOf,
  showTicket,
  signIn,
  test,
} from './support';

test('door staff see only their events, and Riverside opens on their gate', async ({ page }) => {
  await signIn(page);

  const events = page.getByRole('list').getByRole('button');

  await expect(events).toHaveCount(2);
  await expect(page.getByRole('button', { name: /Riverside Festival 2027/ })).toBeVisible();
  await page.getByRole('button', { name: /Riverside Festival 2027/ }).click();
  await expect(page.getByText('Main gate', { exact: true })).toBeVisible();
});

test('a scan lets someone in once, online', async ({ page }) => {
  const { credential, name } = await buyTicket(page);

  await signIn(page);
  await openMoonlight(page);
  await showTicket(page, credential);
  await expect(resultOf(page)).toContainText('Let them in', { timeout: 15_000 });
  await expect(resultOf(page)).toContainText(name);
  await expect(resultOf(page)).not.toContainText('Checked on this phone');
  await expect(resultOf(page)).toBeHidden({ timeout: 5000 });
  await expect(resultOf(page)).toContainText('Already used', { timeout: 15_000 });
  await expect(resultOf(page)).toContainText(DOOR.name);
});

/**
 * A sheet slides up from below the screen, and its body is a scroll-snap container that closes
 * when it is scrolled away. A click before it has arrived makes Playwright scroll the button into
 * view, which dismisses the sheet, so this waits for the button to be on screen first.
 */
async function pressInSheet(button: Locator): Promise<void> {
  await expect(button).toBeInViewport();
  await button.click();
}

/** Every address the service worker has kept, as paths. */
async function cachedPaths(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const names = await caches.keys();
    const requests = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));

    return requests.flat().map(({ url }) => new URL(url).pathname);
  });
}

test('the service worker keeps the app and never an answer from the API', async ({ page }) => {
  await signIn(page);
  await openMoonlight(page);
  await page.evaluate(() => navigator.serviceWorker.ready);

  // Installing keeps the page's built files as well as the page, before any reload.
  await expect
    .poll(async () => (await cachedPaths(page)).some((path) => path.startsWith('/_next/static/')))
    .toBe(true);

  // Once the worker controls the page, a reload sends the session, the events and the manifest
  // through it, which is every read that names a person.
  const answered = page.waitForResponse((response) =>
    new URL(response.url()).pathname.startsWith('/v1/'),
  );

  await page.reload();
  await answered;

  await expect.poll(() => cachedPaths(page)).toContain('/');
  expect((await cachedPaths(page)).filter((path) => path.startsWith('/v1/'))).toEqual([]);
});

test('with no signal it checks tickets itself, then sends them when signal returns', async ({
  page,
  context,
}) => {
  const first = await buyTicket(page);
  const second = await buyTicket(page);

  await signIn(page);
  await openMoonlight(page);
  await context.setOffline(true);

  await showTicket(page, first.credential);
  await expect(resultOf(page)).toContainText('Let them in', { timeout: 15_000 });
  await expect(resultOf(page)).toContainText('Checked on this phone');
  await resultOf(page).click();
  await showTicket(page, null);
  await expect(page.getByRole('status').filter({ hasText: 'No signal' })).toContainText(
    '1 to send',
  );

  // A forged ticket fails the signature check, with no server to ask.
  await showTicket(page, `${first.credential.slice(0, -6)}AAAAAA`);
  await expect(resultOf(page)).toContainText('Not a valid ticket', { timeout: 15_000 });
  await resultOf(page).click();
  await showTicket(page, null);

  // Search works from the list on the phone.
  await page.getByRole('tab', { name: 'Search' }).click();
  await page.getByLabel('Name, door code or order code').fill(second.manualCode);
  await page
    .getByRole('listitem')
    .filter({ hasText: second.name })
    .getByRole('button', { name: 'Let in' })
    .click();
  await expect(resultOf(page)).toContainText('Let them in');
  await expect(resultOf(page)).toBeHidden({ timeout: 5000 });

  await page.getByRole('tab', { name: 'Stats' }).click();
  await expect(page.getByText('2 scans are waiting for signal.')).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText('Everything scanned here has reached the server.')).toBeVisible({
    timeout: 20_000,
  });

  // The server agrees: both are in.
  await page.getByRole('tab', { name: 'Scan' }).click();
  await showTicket(page, first.credential);
  await expect(resultOf(page)).toContainText('Already used', { timeout: 15_000 });
});

test('a ticket let in elsewhere while this phone had no signal is flagged after sync', async ({
  page,
  context,
}) => {
  const { credential, name } = await buyTicket(page);

  await signIn(page);
  await openMoonlight(page);
  await context.setOffline(true);
  await showTicket(page, credential);
  await expect(resultOf(page)).toContainText('Checked on this phone', { timeout: 15_000 });
  await resultOf(page).click();
  await showTicket(page, null);

  // Another door, online, lets the same ticket in first.
  const other = await context.browser()?.newContext();
  const admin = await other?.newPage();

  // Narrowing the optionals Playwright's API returns, not a branch in what is being tested: both
  // are always present here, and the throw turns a broken fixture into a clear failure.
  // eslint-disable-next-line playwright/no-conditional-in-test -- narrowing the fixture
  if (!other || !admin) {
    throw new Error('No second browser context');
  }

  const signedIn = await admin.request.post(`${API}/auth/sign-in/email`, {
    data: { email: 'admin@mela.com', password: 'Admin@123' },
    headers: { Origin: DOOR_APP },
  });

  expect(signedIn.ok()).toBe(true);

  const memberships = (await (await admin.request.get(`${API}/organizations`)).json()) as {
    items: { id: string; name: string }[];
  };
  const riverside = memberships.items.find(({ name: org }) => org === 'Riverside Events');
  const events = (await (
    await admin.request.get(`${API}/organizations/${riverside?.id ?? ''}/checkin/events`)
  ).json()) as { items: { id: string; name: string }[] };
  const moonlight = events.items.find(({ name: event }) => event === 'Moonlight Jazz Night');
  const scanned = await admin.request.post(
    `${API}/organizations/${riverside?.id ?? ''}/events/${moonlight?.id ?? ''}/checkin/scans`,
    { data: { credential, clientId: randomUUID() }, headers: { Origin: DOOR_APP } },
  );

  expect(((await scanned.json()) as { outcome: string }).outcome).toBe('ADMITTED');
  await other.close();

  await context.setOffline(false);
  await page.getByRole('tab', { name: 'Stats' }).click();
  await expect(page.getByRole('heading', { name: 'Check these' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(name)).toBeVisible();
  await expect(page.getByText(/was already in/)).toBeVisible();
});

test('signing out with unsent scans says so first, then leaves nothing behind', async ({
  page,
  context,
}) => {
  const { credential } = await buyTicket(page);

  await signIn(page);
  await openMoonlight(page);
  await context.setOffline(true);
  await showTicket(page, credential);
  await expect(resultOf(page)).toContainText('Checked on this phone', { timeout: 15_000 });
  await resultOf(page).click();
  await page.getByRole('button', { name: 'Choose another event' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();

  const dialog = page.getByRole('alertdialog');

  await expect(dialog).toContainText('1 scans haven’t been sent');
  await pressInSheet(dialog.getByRole('button', { name: 'Stay signed in' }));
  await expect(dialog).toBeHidden();

  await context.setOffline(false);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await pressInSheet(page.getByRole('alertdialog').getByRole('button', { name: /sign out/i }));
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();

  const databases = await page.evaluate(async () =>
    (await indexedDB.databases()).map(({ name }) => name),
  );

  expect(databases).not.toContain('mela-door');
});

test('installs as an app that opens on the scanner', async ({ page }) => {
  const manifest = (await (await page.request.get('/manifest.webmanifest')).json()) as Record<
    string,
    unknown
  >;

  expect(manifest).toMatchObject({
    start_url: '/',
    display: 'standalone',
    name: 'Mela Door',
  });
});
