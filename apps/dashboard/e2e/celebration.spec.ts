import type { Page } from '@playwright/test';

import { addOne, confirmAge, expect, STOREFRONT, test } from './support';

/**
 * The burst of ticket stubs behind a finished purchase (doc 14, decision 320).
 *
 * Everything true about the burst itself is arithmetic, and `ticket-fall-flight.spec.ts` holds it
 * to that. What only a browser can answer is the pair of decisions around it: that someone who
 * asked for less movement is given none of it — not a frozen frame and not a canvas — and that
 * someone who did not is given a burst. The rest of the suite runs with reduced motion on, so
 * without this file the second half would never be exercised at all.
 *
 * What is deliberately not asserted here is that nothing was downloaded. It is true of a built
 * storefront — no server output references the scene's chunk or three.js, so nothing preloads
 * them — but a development server eagerly fetches the small scene module for its own reasons,
 * and a test that passes under `pnpm test:e2e` and fails under `pnpm test:e2e:dev` is a trap for
 * whoever meets it next. `scene-payload.spec.ts` holds that line instead, by reading the module
 * graph, where the answer does not depend on which server is serving.
 */
async function buyAFreeTicket(page: Page) {
  await page.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

  const tickets = page.getByRole('region', { name: 'Tickets' });

  await addOne(tickets, 'Free Pre-show Talk');
  await tickets.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('First name').fill('Ada');
  await page.getByLabel('Last name').fill('Byron');
  await page.getByLabel('Email', { exact: true }).fill('ada@example.com');
  await page.getByLabel('Phone').fill('07700 900123');
  await page.getByLabel('Address', { exact: true }).fill('1 Clifton Road');
  await page.getByLabel('Town or city').fill('Bristol');
  await page.getByLabel('Postcode').fill('BS1 5TR');
  await confirmAge(page);
  await page.getByRole('button', { name: 'Get tickets' }).click();

  await expect(page.getByRole('heading', { name: "You're going!" })).toBeVisible();
}

test.describe('the confirmation', () => {
  test.describe('for someone who asked for less movement', () => {
    test('celebrates in words alone, and never builds a canvas', async ({ page }) => {
      await buyAFreeTicket(page);

      // Not a still frame, which is what the hero field gives someone who asked for less: a held
      // confetti burst says nothing, so there is no canvas and no WebGL context at all.
      await expect(page.locator('main canvas')).toHaveCount(0);

      // The page that says the purchase worked was never waiting on any of it.
      await expect(page.getByText(/ME-[A-Z2-9]{6}/)).toBeVisible();
      await expect(page.getByRole('link', { name: 'View your tickets' })).toBeVisible();
    });
  });

  test.describe('for everyone else', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('throws a burst of ticket stubs behind the words', async ({ page }) => {
      await buyAFreeTicket(page);

      const canvas = page.locator('main canvas');

      await expect(canvas).toHaveCount(1);
      // Drawn rather than merely present: the canvas is transparent until the scene has a frame
      // on it, so a chunk that never arrived or a browser with no WebGL would leave it at zero.
      await expect(canvas).toHaveCSS('opacity', '1');

      const size = await canvas.boundingBox();

      expect(size?.width ?? 0).toBeGreaterThan(0);
      expect(size?.height ?? 0).toBeGreaterThan(0);
    });
  });
});
