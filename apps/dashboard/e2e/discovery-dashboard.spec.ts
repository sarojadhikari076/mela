import type { Page } from '@playwright/test';

import { createOrganisation, signUpAndConfirm } from './sign-up';
import { API, createEvent, expect, PASSWORD, STORAGE_STATE, test, openEventTab } from './support';

/**
 * Stream C's slice C3 (decisions 532 and 533): the event form's city, venue and lineup, the
 * organiser's public profile, and the console's Discovery page, each photographed at desktop and
 * phone widths, the organiser's screens in English and Nepali.
 */
const SCREENS = 'test-results/discovery-screens';
const WIDTHS = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };

async function photograph(page: Page, name: string) {
  for (const [width, size] of Object.entries(WIDTHS)) {
    await page.setViewportSize(size);
    await page.screenshot({ path: `${SCREENS}/${name}-${width}.png`, fullPage: true });
  }

  await page.setViewportSize(WIDTHS.desktop);
}

test.describe('as the seeded admin', () => {
  test.use({ storageState: STORAGE_STATE });

  test('an organiser places an event in a city, at a new venue, with a lineup in order', async ({
    page,
  }) => {
    const stamp = String(Date.now());
    const name = `E2E Placed ${stamp}`;

    await createEvent(page, name);
    await openEventTab(page, 'Settings');
    await page.getByRole('tab', { name: 'Date and place' }).click();
    await page.getByRole('button', { name: /Listed in/ }).click();
    await page.getByRole('option', { name: 'London' }).click();
    await page.getByRole('combobox', { name: 'Venue' }).fill(`E2E Hall ${stamp}`);
    // A new name: nothing matches, so the list says so and is closed, as a person would.
    await expect(page.getByText('Nothing Mela knows matches yet.')).toBeVisible();
    await page.keyboard.press('Escape');
    await photograph(page, 'event-form-place-en');

    await page.getByRole('tab', { name: 'Details' }).click();
    await expect(page).toHaveURL(/tab=details/);

    const artist = page.getByRole('combobox', { name: 'Find or add an artist' });
    const suggestion = page.getByRole('option', { name: /Asha Gurung/ });

    // The tab's panel can render again under a field already typed in, and React Aria then never
    // heard of its focus and opens no list. Typing again in the settled panel does open it.
    await expect(async () => {
      await artist.fill('');
      await artist.fill('Asha Gur');
      await expect(suggestion).toBeVisible({ timeout: 2_000 });
    }).toPass();
    await suggestion.click();
    await artist.fill(`E2E Newcomers ${stamp}`);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.getByRole('button', { name: `Move E2E Newcomers ${stamp} up` }).click();

    const lineup = page.getByRole('list', { name: 'Lineup' });

    await expect(lineup.getByRole('listitem').first()).toContainText(`E2E Newcomers ${stamp}`);
    await photograph(page, 'event-form-lineup-en');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Event saved')).toBeVisible();

    await page.reload();
    await page.getByRole('tab', { name: 'Details' }).click();
    await expect(page.getByRole('list', { name: 'Lineup' }).getByRole('listitem')).toHaveText([
      new RegExp(`E2E Newcomers ${stamp}`),
      /Asha Gurung/,
    ]);
  });

  test('an organiser writes the public profile buyers read on their page', async ({
    page,
    request,
  }) => {
    await page.goto('/settings/profile');
    await page.getByLabel('About').fill('Festivals by the river since 2019.');
    await page.getByRole('button', { name: 'Add a link' }).click();
    await page.getByRole('textbox', { name: /^Link 1/ }).fill('https://example.com/riverside');
    await page
      .getByRole('region', { name: 'Unsaved changes' })
      .getByRole('button', { name: 'Save' })
      .click();
    await expect(page.getByText('Profile saved')).toBeVisible();
    await photograph(page, 'settings-profile-en');

    const profile = await request.get(`${API}/public/organizers/riverside-events`);

    expect(await profile.json()).toMatchObject({
      about: 'Festivals by the river since 2019.',
      links: ['https://example.com/riverside'],
    });
  });

  test('staff reorder the featured shelf, and the listing follows', async ({ page, request }) => {
    await page.goto('/platform/discovery');

    const shelf = page.getByRole('list', { name: 'Featured, in order' });

    await expect(shelf).toContainText('Bhaktapur Jatra Nights');
    await page.getByRole('button', { name: 'Take Bhaktapur Jatra Nights off the shelf' }).click();
    await page.getByRole('button', { name: 'Move Asha Gurung Live in Sydney up' }).click();
    await photograph(page, 'console-discovery');
    await page.getByRole('button', { name: 'Save the shelf' }).click();
    await expect(page.getByText('Featured events saved')).toBeVisible();

    const featured = await request.get(`${API}/public/events?featured=true`);
    const slugs = ((await featured.json()) as { items: { slug: string }[] }).items.map(
      ({ slug }) => slug,
    );

    expect(slugs).toEqual(['asha-gurung-live-sydney', 'pokhara-lakeside-live']);
  });
});

test('a Nepali organiser sees the same fields in Nepali', async ({ page }) => {
  await signUpAndConfirm(page, {
    name: 'Bhasa Organiser',
    email: `placing-${String(Date.now())}@example.com`,
    password: PASSWORD,
  });
  await createOrganisation(page, { name: `E2E Nepali ${String(Date.now())}`, country: 'Nepal' });
  await expect(page).not.toHaveURL('/organizations/new');

  await expect(async () => {
    await page.getByRole('button', { name: 'Account menu' }).click();
    await expect(page.getByRole('radio', { name: 'नेपाली' })).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await page.getByRole('radio', { name: 'नेपाली' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ne-NP');

  await page.goto('/settings/profile');
  await expect(page.getByRole('heading', { name: 'सार्वजनिक प्रोफाइल' })).toBeVisible();
  await photograph(page, 'settings-profile-ne');

  // The three steps that make an event, in Nepali; the lineup is set on the event after.
  await page.goto('/events/new');
  await expect(page.getByRole('heading', { level: 2, name: 'आधारभूत' })).toBeVisible();
  await photograph(page, 'event-form-ne');
});
