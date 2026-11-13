import type { APIRequestContext } from '@playwright/test';

import {
  API,
  DASHBOARD,
  expect,
  FINANCE,
  followLink,
  signIn,
  STORAGE_STATE,
  test,
  type Page,
} from './support';

/** Seeded by `pnpm db:seed`: another organiser, so nothing here touches Riverside's data. */
const HARBOUR = { name: 'Harbour Sound Co.', event: 'Harbour Lights Weekender' };

/** Puts Harbour back as seeded, so a test that failed halfway can't fail the next one. */
async function resetHarbour(request: APIRequestContext) {
  const headers = { origin: DASHBOARD };
  const organizations = (await (
    await request.get(`${API}/platform/organizations?q=harbour-sound`)
  ).json()) as { items: { id: string }[] };
  const events = (await (
    await request.get(`${API}/platform/events?q=harbour-lights-weekender`)
  ).json()) as { items: { id: string }[] };

  for (const { id } of organizations.items) {
    await request.post(`${API}/platform/organizations/${id}/reinstate`, { headers });
  }

  for (const { id } of events.items) {
    await request.post(`${API}/platform/events/${id}/restore`, { headers });
  }
}

/**
 * The event's row, found by the text in it rather than by `getByRole('row', { name })`.
 *
 * A row's accessible name here comes from `aria-labelledby` pointing at its name cell, and React
 * Aria regenerates those ids when the table re-renders — which is exactly what a `router.refresh()`
 * after Take down or Restore causes. A name-based locator can then stop resolving at all, and fail
 * with "element(s) not found" while the product has done the right thing. `hasText` reads the
 * row's own text, so a new id cannot hide it.
 */
const eventRow = (page: Page) => page.getByRole('row').filter({ hasText: HARBOUR.event });

/** Opens a row's "⋯" menu, trying again if the first press came before the page hydrated. */
async function openEventMenu(page: Page) {
  await expect(async () => {
    await page.getByRole('button', { name: `${HARBOUR.event} actions` }).click();
    await expect(page.getByRole('menu')).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}

async function openHarbour(page: Page) {
  await page.goto('/platform/organizations?q=harbour');
  await followLink(page, page.getByRole('link', { name: HARBOUR.name }));
  // The first visit compiles the page in development.
  await expect(page.getByRole('heading', { level: 1, name: HARBOUR.name })).toBeVisible({
    timeout: 20_000,
  });
}

test.describe('the platform console, as a platform admin', () => {
  test.use({ storageState: STORAGE_STATE });

  test.beforeEach(async ({ page }) => {
    await resetHarbour(page.request);
  });

  test('opens from the account menu, with the overview and every section', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Platform console' }).click();

    await expect(page.getByRole('heading', { name: 'Platform overview' })).toBeVisible();
    await expect(page.getByText('Our fees').first()).toBeVisible();

    const sections = page.getByRole('navigation', { name: 'Platform' });

    for (const [link, heading] of [
      ['Organisations', 'Organisations'],
      ['Events', 'Events'],
      ['People', 'People'],
      ['Orders', 'Orders'],
      ['Platform log', 'Platform log'],
      ['System', 'System'],
    ] as const) {
      await sections.getByRole('link', { name: link }).click();
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible({
        timeout: 20_000,
      });
    }

    await page.getByRole('tab', { name: 'Queues' }).click();
    await expect(page.getByRole('grid', { name: 'Background queues' })).toContainText('heartbeat');
  });

  test('totals one currency at a time, with a switch to the others', async ({ page }) => {
    // Seeded: Riverside sells in pounds and Saptarangi Events in Sydney in dollars. The two are
    // never added (decision 431), and pounds, with the most orders, is what the console opens on.
    await page.goto('/platform');

    const currency = page.getByRole('radiogroup', { name: 'Currency' });

    await expect(currency.getByRole('radio', { name: 'GBP' })).toBeChecked();
    await currency.getByRole('radio', { name: 'AUD' }).click();

    await expect(page).toHaveURL(/currency=AUD/);
    await expect(currency.getByRole('radio', { name: 'AUD' })).toBeChecked();
    await expect(page.getByText(/A\$/).first()).toBeVisible();
  });

  test('suspends an organisation, which stops its event page, and reinstates it', async ({
    page,
  }) => {
    await openHarbour(page);

    await page.getByRole('button', { name: 'Suspend' }).click();
    await page.getByRole('button', { name: 'Suspend', exact: true }).last().click();
    await expect(page.getByText('Say why, in at least 10 characters')).toBeVisible();

    await page.getByLabel('Why?').fill('E2E check: suspending and reinstating');
    await page.getByRole('button', { name: 'Suspend', exact: true }).last().click();
    await expect(page.getByText(/Suspended on/)).toBeVisible();
    await expect(page.getByText('E2E check: suspending and reinstating').first()).toBeVisible();

    // Buyers can't reach or buy it. The cached page itself catches up within a minute.
    const publicEvent = await page.request.get(`${API}/public/events/harbour-lights-weekender`);

    expect(publicEvent.status()).toBe(404);

    await page.getByRole('button', { name: 'Reinstate' }).click();
    await page.getByRole('button', { name: 'Reinstate', exact: true }).last().click();
    await expect(page.getByText(/Suspended on/)).toBeHidden();
    await page.getByRole('tab', { name: 'History' }).click();
    await expect(page.getByText(/^Reinstated/).first()).toBeVisible();
  });

  test('keeps a support note on an organisation', async ({ page }) => {
    const note = `E2E note ${String(Date.now())}`;

    await openHarbour(page);
    await page.getByRole('tab', { name: 'Notes' }).click();
    await page.getByLabel('Add a note').fill(note);
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByText(note)).toBeVisible();
  });

  test('takes an event down and restores it', async ({ page }) => {
    await page.goto('/platform/events?q=harbour+lights');
    await openEventMenu(page);
    await page.getByRole('menuitem', { name: 'Take down' }).click();
    await page.getByLabel('Why?').fill('E2E check: taking down and restoring');
    await page.getByRole('button', { name: 'Take down', exact: true }).last().click();

    await expect(eventRow(page)).toContainText('Taken down');

    await openEventMenu(page);
    await page.getByRole('menuitem', { name: 'Restore' }).click();
    await page.getByRole('button', { name: 'Restore', exact: true }).last().click();

    await expect(eventRow(page)).not.toContainText('Taken down');
  });

  test('every change is in the platform log', async ({ page }) => {
    await page.goto('/platform/audit-log?target=EVENT');
    await expect(
      page.getByRole('row', { name: /Restored Harbour Lights Weekender/ }).first(),
    ).toBeVisible();
  });

  test('shows a person, and won’t let you change your own access', async ({ page }) => {
    await page.goto('/platform/users?q=admin%40mela.com');
    await followLink(page, page.getByRole('link', { name: 'Admin', exact: true }));

    await expect(page.getByText('Another admin changes your own access.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Disable account' })).toBeHidden();
    await expect(page.getByText('Riverside Events')).toBeVisible();
  });
});

test.describe('the platform console, as an organiser', () => {
  test('is not found, and the account menu doesn’t offer it', async ({ page }) => {
    await signIn(page, FINANCE);
    await page.getByRole('button', { name: 'Account menu' }).click();
    await expect(page.getByRole('menuitem', { name: 'Platform console' })).toBeHidden();
    await page.keyboard.press('Escape');

    await page.goto('/platform');
    await expect(page.getByRole('heading', { name: 'Platform overview' })).toBeHidden();
    await expect(
      page
        .getByRole('heading', { name: 'We can’t find that page' })
        .or(page.getByRole('heading', { name: "We can't find that page" })),
    ).toBeVisible();
  });
});
