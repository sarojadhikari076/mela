import type { Page } from '@playwright/test';

import { expect, test, STORAGE_STATE } from './support';

test.use({ storageState: STORAGE_STATE });

/**
 * The page rail, under the header, for the waits no loading boundary covers.
 *
 * Every test here slows the server's reply on purpose. That is the whole subject: locally the API
 * answers inside the delay the rail waits out, so on a fast stack the correct behaviour is that
 * nothing appears at all, and the only way to see the rail is to make a request take the time a
 * real one takes on a bad connection.
 *
 * The suite runs with `reducedMotion: 'reduce'` (see `playwright.config.ts`), so what these
 * assert is the still rail that someone who asked for less movement gets. That is deliberate:
 * it is the variant with no animation to race, and the one most likely to be left broken,
 * because nobody developing this feature looks at it.
 *
 * **The other half of the policy is not tested here, on purpose.** That a fast navigation shows
 * no rail at all cannot be asserted against a server: `pnpm test:e2e:dev` compiles each page as
 * it is first asked for, so a navigation there takes longer than the delay and the rail correctly
 * appears, while the same test against a production build would pass. A test whose answer depends
 * on how busy the machine was is worse than no test. The delay is asserted exactly, on a fake
 * clock, in `packages/ui/src/pending-work.spec.ts`.
 */

const RAIL = '.page-rail';
const SLOW_MS = 3_000;

/**
 * Delays every server render by `SLOW_MS`, the navigation under test included. `**` rather than a
 * tighter pattern because a route change and a filter ask for the payload in slightly different
 * shapes, and this is about the wait, not the URL.
 */
async function onASlowConnection(page: Page): Promise<void> {
  await page.route(
    (url) => url.searchParams.has('_rsc'),
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, SLOW_MS));
      await route.continue();
    },
  );
}

test('a slow filter raises the rail, and it goes when the rows arrive', async ({ page }) => {
  await page.goto('/audience');

  const rail = page.locator(RAIL);

  // Nothing is in flight, so there is nothing on screen to say so.
  await expect(rail).toHaveCount(0);

  await onASlowConnection(page);

  // A page change keeps the same route segment, so `loading.tsx` is never remounted and this is
  // the case the rail exists for.
  await page.getByRole('button', { name: 'Page 2', exact: true }).click();

  await expect(rail).toBeVisible();

  await expect(page).toHaveURL(/page=2/);
  await expect(rail).toHaveCount(0);
});

/**
 * The regression test for the starvation CI found on 10 November 2026, and the reason this one
 * drives the live stream itself instead of waiting for a sale to happen.
 *
 * `LiveProvider` reads the page again with `router.refresh()` whenever the event stream says
 * something the open route shows has changed. A refresh refetches from the root, so it is a new
 * transition, and Next writes the new address only once React commits a navigation -- which means
 * a beat landing before that commit supersedes the navigation.
 *
 * **One beat is not the bug; a stream of them is.** A single refresh only costs the navigation a
 * round trip, and it still lands. What breaks it is beats arriving as fast as `REFRESH_GAP_MS`
 * allows while each refetch takes longer than that gap, because then there is never a moment with
 * nothing in flight for React to commit in, and the address never changes at all. On a slow
 * connection -- the case the rail exists for -- a busy on-sale does exactly that, and the click
 * looks ignored for as long as the selling goes on.
 *
 * CI hit it by accident: three spec files run side by side against one organisation, so another
 * file's orders were a real stream of signals arriving while this file's navigation was
 * deliberately slow. That is a test whose answer depends on what else is running, so the signals
 * are delivered here on purpose. `connectLive` passes everything it hears to the organisation's
 * other tabs over a `BroadcastChannel`, which is how a sale on another page would reach this one,
 * so posting on a channel of that name is the real path rather than a hook into the provider.
 */
test('a busy on-sale does not throw away a slow navigation', async ({ page }) => {
  // The channel is named after the organisation, and the stream's own address carries its id.
  const stream = page.waitForRequest((request) => request.url().includes('/live'));

  await page.goto('/audience');

  const organizationId = /organizations\/([^/]+)\/live/.exec((await stream).url())?.[1];

  expect(organizationId).toBeTruthy();

  await onASlowConnection(page);

  // Faster than the beat's own gap, so a beat is always due. Left running for the rest of the
  // test: the page closes with it, and the point is that the selling does not stop.
  await page.evaluate(
    (name) => {
      const channel = new BroadcastChannel(name);

      setInterval(() => {
        channel.postMessage({ kind: 'resync' });
      }, 500);
    },
    `mela-live:${String(organizationId)}`,
  );

  await page.getByRole('button', { name: 'Page 2', exact: true }).click();

  // The click still has to land. Before the fix the address stayed on page 1 for as long as the
  // signals kept coming, which here is for ever.
  await expect(page).toHaveURL(/page=2/);
  // And the rows with it, rather than the address alone. The count is the list's own, not the
  // header's live badge, so it is scoped to the pager it belongs to.
  await expect(page.getByRole('navigation', { name: 'Pages' }).getByRole('status')).toContainText(
    /Showing 26/,
  );
});

test('a slow link raises the rail', async ({ page }) => {
  await page.goto('/audience');
  await onASlowConnection(page);

  const rail = page.locator(RAIL);

  // Finance is prefetched by the time the sidebar has rendered, so a plain click would be
  // instant. Asking for it cold is what a real slow connection does to every first visit.
  // 'Issues' is in the sidebar twice, the organisation's and the open event's. The first is
  // the organisation's.
  const link = page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Issues', exact: true })
    .first();

  await link.click();

  await expect(rail).toBeVisible();
  await expect(page).toHaveURL('/issues');
});

test('the rail sits on the header and shifts nothing', async ({ page }) => {
  await page.goto('/audience');

  const main = page.locator('#main');
  const before = await main.boundingBox();

  await onASlowConnection(page);
  await page.getByRole('button', { name: 'Page 2', exact: true }).click();

  const rail = page.locator(RAIL);

  await expect(rail).toBeVisible();

  // The reason it is absolute: a rail that took up space would push the page down on every slow
  // click, and the eye reads that as the layout breaking rather than as progress.
  expect(await main.boundingBox()).toEqual(before);

  const box = await rail.boundingBox();
  const header = await page.locator('header').first().boundingBox();

  expect(box?.height).toBeLessThanOrEqual(3);
  // On the header's bottom edge, within a pixel either way.
  expect(
    Math.abs((box?.y ?? 0) + (box?.height ?? 0) - (header?.y ?? 0) - (header?.height ?? 0)),
  ).toBeLessThanOrEqual(1);
});
