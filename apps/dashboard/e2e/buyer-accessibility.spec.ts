import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { addOne, confirmAge, expect, STOREFRONT, test } from './support';

/** Doc 03 and doc 04: WCAG 2.2 AA on every buyer journey. */
const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Each violation as one readable line, so a failure says what to fix and where. */
async function violations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page })
    .withTags(WCAG_AA)
    // Stripe's payment form is its own document, which Stripe tests.
    .exclude('iframe[name^="__privateStripe"]')
    // React Aria's hidden announcer briefly points at a label that's already gone. It's the
    // library's, it empties itself within seconds, and nothing on screen comes from it.
    .exclude('[data-live-announcer]')
    .analyze();

  return results.violations.flatMap(({ id, help, nodes }) =>
    nodes.map(({ target }) => `${id}: ${help} at ${target.join(' ')}`),
  );
}

async function expectAccessible(page: Page) {
  expect(await violations(page)).toEqual([]);
}

async function fillBuyer(page: Page, email: string) {
  await page.getByLabel('First name').fill('Ada');
  await page.getByLabel('Last name').fill('Byron');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Phone').fill('07700 900123');
  await page.getByLabel('Address', { exact: true }).fill('1 Clifton Road');
  await page.getByLabel('Town or city').fill('Bristol');
  await page.getByLabel('Postcode').fill('BS1 5TR');
  // The event is 18+, so every ticket asks (decision 553).
  await confirmAge(page);
}

/** The 18+ box by keyboard alone (`press` focuses it, the space bar ticks it), then Enter (decision 553). */
async function tickAgeAndSubmitWithKeys(page: Page) {
  await page.getByRole('checkbox', { name: /Everyone in this order will be/ }).press('Space');
  await page.keyboard.press('Enter');
}

for (const theme of ['dark', 'light'] as const) {
  test.describe(`buyer pages pass WCAG 2.2 AA, ${theme}`, () => {
    // Entrances fade in, and a half-faded frame isn't what anyone reads. Reduced motion is a real
    // setting buyers use, so it's checked as they'd see it.
    test.use({ colorScheme: theme, reducedMotion: 'reduce' });

    test('listing and event page', async ({ page }) => {
      await page.goto(STOREFRONT);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectAccessible(page);

      await page.goto(`${STOREFRONT}/e/riverside-festival-2027`);
      await expect(page.getByRole('region', { name: 'Tickets' })).toBeVisible();
      await expectAccessible(page);
    });

    // Decision 440: the same pages in Nepali, with their own `lang` and the switch back.
    test('listing and event page in Nepali', async ({ page }) => {
      await page.goto(`${STOREFRONT}/ne/e/dhun-nights-kathmandu-2027`);
      await expect(page.locator('html')).toHaveAttribute('lang', 'ne-NP');
      await expect(page.getByRole('region', { name: 'टिकट' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'English' })).toBeVisible();
      await expectAccessible(page);
    });

    test('checkout, with its errors showing, and a free order to the tickets', async ({ page }) => {
      await page.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

      const tickets = page.getByRole('region', { name: 'Tickets' });

      await addOne(tickets, 'Free Pre-show Talk');
      await tickets.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByRole('timer')).toBeVisible();
      await expectAccessible(page);

      await page.getByRole('button', { name: 'Get tickets' }).click();
      await expect(page.getByText('Enter your first name')).toBeVisible();
      await expectAccessible(page);

      await fillBuyer(page, `a11y-${String(Date.now())}@example.com`);
      await page.getByRole('button', { name: 'Get tickets' }).click();
      await expect(page.getByRole('heading', { name: "You're going!" })).toBeVisible();
      await expectAccessible(page);

      await page.getByRole('link', { name: 'View your tickets' }).click();
      await expect(page.getByRole('img', { name: 'QR code for Free Pre-show Talk' })).toBeVisible({
        timeout: 15_000,
      });
      await expectAccessible(page);
    });

    test('a keyboard alone gets a free ticket, with 44px steppers and focus on the first problem', async ({
      page,
    }) => {
      await page.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

      const more = page.getByRole('button', { name: 'One more Free Pre-show Talk' });

      await more.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByText('Free Pre-show Talk: 1')).toBeAttached();

      const box = await more.boundingBox();

      // Doc 04: touch targets of at least 44px.
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);

      await page
        .getByRole('region', { name: 'Tickets' })
        .getByRole('button', { name: 'Continue' })
        .focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('timer')).toBeVisible();
      await expect(page.getByRole('list', { name: 'Checkout progress' })).toContainText(
        'Step 2 of 3: Your details',
      );

      // Submitting empty moves focus to the first field with a problem.
      await page.getByRole('button', { name: 'Get tickets' }).focus();
      await page.keyboard.press('Enter');
      await expect(page.getByLabel('First name')).toBeFocused();

      const answers = ['Ada', 'Byron', `keys-${String(Date.now())}@example.com`, '07700 900123'];

      for (const answer of answers) {
        await page.keyboard.type(answer);
        await page.keyboard.press('Tab');
      }

      await page.getByLabel('Address', { exact: true }).focus();
      await page.keyboard.type('1 Clifton Road');
      await page.getByLabel('Town or city').focus();
      await page.keyboard.type('Bristol');
      await page.getByLabel('Postcode').focus();
      await page.keyboard.type('BS1 5TR');
      await tickAgeAndSubmitWithKeys(page);

      await expect(page.getByRole('heading', { name: "You're going!" })).toBeVisible();
      await expectAccessible(page);
    });

    test('reporting a problem, with its errors, and the report it opens', async ({ page }) => {
      await page.goto(`${STOREFRONT}/e/riverside-festival-2027/help`);
      await expect(page.getByRole('heading', { name: 'Report a problem' })).toBeVisible();
      await expectAccessible(page);

      await page.getByRole('button', { name: 'Send report' }).click();
      await expect(page.getByText('Choose what this is about')).toBeVisible();
      await expectAccessible(page);

      // Safety turns the emergency note into an alert, which must still read clearly.
      await page.getByRole('button', { name: /What’s it about/ }).click();
      await page.getByRole('option', { name: /^Safety concern/ }).click();
      // axe would measure the list while it fades out.
      await expect(page.getByRole('listbox')).toBeHidden();
      await expect(page.getByRole('alert').filter({ hasText: 'call 999' })).toBeVisible();
      await expectAccessible(page);

      await page.goto(`${STOREFRONT}/issues/IR-ZZZZZZ`);
      await expect(page.getByRole('heading', { name: 'We can’t open this report' })).toBeVisible();
      await expectAccessible(page);
    });

    test('Find My Tickets and a missing page', async ({ page }) => {
      await page.goto(`${STOREFRONT}/find-tickets`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectAccessible(page);

      await page.goto(`${STOREFRONT}/e/nothing-here-at-all`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectAccessible(page);
    });
  });
}
