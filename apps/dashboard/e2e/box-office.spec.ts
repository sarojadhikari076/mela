import { ADMIN, expect, signIn, test } from './support';

/**
 * The box office in the dashboard (decisions 457 and 459). `seller@mela.com` is Sanu Café, with
 * twenty General entry at Dhun Nights (`seed/box-office.ts`).
 *
 * A session of its own: switching organisation changes the session's active one, and the shared
 * admin session is in use by other files at the same time.
 */
test.use({ storageState: { cookies: [], origins: [] } });

test('a manager sets several tickets aside for a seller in one save', async ({ page }) => {
  await signIn(page, ADMIN);

  // Through the command palette, which switches as the sidebar's picker does.
  await page.getByRole('button', { name: 'Search' }).first().click();
  await page.getByRole('searchbox').fill('Dhun');
  await page.getByRole('option', { name: /^Switch to Dhun Live/ }).click();
  await expect(page.getByText("You're managing Dhun Live.")).toBeVisible();

  await page.goto('/events/dhun-nights-kathmandu-2027/box-office');
  await page.getByRole('button', { name: 'Change what is set aside for Sanu Café' }).click();

  const drawer = page.getByRole('dialog', { name: 'Tickets for Sanu Café' });

  // What they have already, to change rather than retype.
  await expect(drawer.getByRole('textbox', { name: 'General entry' })).toHaveValue('20');
  await drawer.getByRole('textbox', { name: 'Front of stage' }).fill('3');
  await drawer.getByRole('button', { name: 'Save' }).click();
  await expect(drawer).toBeHidden();

  const sanu = page.getByRole('listitem').filter({ hasText: 'seller@mela.com' });

  await expect(sanu.getByText('Front of stage')).toBeVisible();
  await expect(sanu.getByText('0 of 3 sold · 3 left')).toBeVisible();
  await expect(sanu.getByText(/of 20 sold/)).toBeVisible();
});
