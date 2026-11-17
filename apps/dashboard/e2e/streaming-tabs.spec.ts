import type { Page } from '@playwright/test';

import { expect, followLink, STORAGE_STATE, test } from './support';

test.use({ storageState: STORAGE_STATE });

/**
 * Holds back the rows of a console organisation page's server-component response that carry its
 * tabs' icons, as a slow network would, until the test lets them through.
 *
 * React's server renderer splits a large row, so on that page the first tab's icon arrives inline
 * and the other four as rows of their own later in the stream ("icon":"$L5a" and so on). A real
 * network delivers them a few milliseconds behind the content; a loaded machine or a phone, later
 * still. Holding them open is that window made as wide as the test needs, without timing anything.
 *
 * The stream stays open while they are held: closing it would make React's client fail every row it
 * is still waiting for, which is a different problem from one that hasn't arrived yet.
 */
async function holdBackTabIcons(page: Page) {
  await page.addInitScript(() => {
    const realFetch = window.fetch.bind(window);
    const encoder = new TextEncoder();
    const releases: (() => void)[] = [];
    const counters = window as unknown as { heldTabIcons: number };

    counters.heldTabIcons = 0;
    Object.assign(window, {
      releaseTabIcons: () => {
        releases.splice(0).forEach((release) => {
          release();
        });
      },
    });

    window.fetch = async (input, init) => {
      const request = new Request(input, init);
      const response = await realFetch(input, init);
      const isPageData =
        request.headers.get('rsc') === '1' &&
        !request.headers.has('next-router-prefetch') &&
        /^\/platform\/organizations\/[^/]+$/.test(new URL(request.url).pathname);

      if (!isPageData) {
        return response;
      }

      let rest = await response.text();
      const held: string[] = [];

      // Each row is `<id>:<JSON>` on a line of its own, and these are plain JSON rows.
      for (const [, id] of rest.matchAll(/"icon":"\$L([0-9a-f]+)"/g)) {
        const row = new RegExp(`(?:^|\\n)(${String(id)}:[^\\n]*\\n)`).exec(rest)?.[1];

        if (row) {
          held.push(row);
          rest = rest.replace(row, '');
        }
      }

      counters.heldTabIcons += held.length;

      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode(rest));
          releases.push(() => {
            held.forEach((row) => {
              controller.enqueue(encoder.encode(row));
            });
            controller.close();
          });
        },
      });
      const shaped = new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });

      // The router reads where the response came from, which a constructed one doesn't know.
      Object.defineProperties(shaped, {
        url: { value: response.url },
        redirected: { value: response.redirected },
      });

      return shaped;
    };
  });
}

test('a page whose tab icons are still streaming in stays on screen and works', async ({
  page,
}) => {
  await holdBackTabIcons(page);
  await page.goto('/platform/organizations?q=harbour');
  await followLink(page, page.getByRole('link', { name: 'Harbour Sound Co.' }));

  const tabs = page.getByRole('tablist', { name: 'This organisation' });

  // React Aria renders a tab's own content only after the page has committed, in an update that
  // cannot wait for the network, so an icon still on its way must hold up only itself: not the
  // page, behind its loading state, in a loop React ends with "This page didn't load" (675).
  await expect(page.getByRole('heading', { level: 1, name: 'Harbour Sound Co.' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(tabs.getByRole('tab')).toHaveCount(5);
  await page.getByRole('tab', { name: 'Team' }).click();
  await expect(page.getByRole('heading', { name: 'Team' })).toBeVisible();
  await expect(page.getByText(/This page didn.t load/)).toBeHidden();
  // Proof the case was built: if the server stops sending icons as rows of their own, this test
  // needs another way to hold one back, rather than passing without testing anything.
  expect(
    await page.evaluate(() => (window as unknown as { heldTabIcons: number }).heldTabIcons),
  ).toBeGreaterThan(0);

  await page.evaluate(() => {
    (window as unknown as { releaseTabIcons: () => void }).releaseTabIcons();
  });
  await expect(tabs.locator('svg')).toHaveCount(5);
});
