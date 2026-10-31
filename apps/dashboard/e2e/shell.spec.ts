import { expect, test } from '@playwright/test';

import { STORAGE_STATE } from './support';

test.use({ storageState: STORAGE_STATE });

test('the sidebar moves between sections and marks the current one', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });

  await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');

  for (const section of ['Events', 'Audience', 'Finance', 'Team', 'Settings']) {
    await nav.getByRole('link', { name: section }).click();

    await expect(page).toHaveURL(`/${section.toLowerCase()}`);
    await expect(page.getByRole('heading', { level: 1, name: section })).toBeVisible();
    await expect(nav.getByRole('link', { name: section })).toHaveAttribute('aria-current', 'page');
  }
});

test('the command palette opens from the keyboard and jumps to a page', async ({ page }) => {
  await page.goto('/');

  const search = page.getByRole('searchbox', { name: 'Jump to a page' });

  // The shortcut only works once the page has hydrated, so keep trying until it opens.
  await expect(async () => {
    await page.keyboard.press('ControlOrMeta+k');
    await expect(search).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(search).toBeFocused();
  await search.fill('fin');
  await expect(page.getByRole('option')).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL('/finance');
  await expect(search).toBeHidden();
});

test('the command palette says when nothing matches', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('searchbox', { name: 'Jump to a page' }).fill('zzz');

  await expect(page.getByText('No matching pages.')).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('the menu opens a drawer that closes after navigating', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden();

    await page.getByRole('button', { name: 'Open menu' }).click();
    const drawer = page.getByRole('dialog', { name: 'Menu' });

    await drawer.getByRole('link', { name: 'Events' }).click();

    await expect(page).toHaveURL('/events');
    await expect(drawer).toBeHidden();
  });

  test('the organisation switcher works from inside the drawer', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page
      .getByRole('dialog', { name: 'Menu' })
      .getByRole('button', { name: /Switch organisation/ })
      .click();

    await expect(page.getByRole('menuitem', { name: 'New organisation' })).toBeVisible();
  });

  test('the page does not scroll sideways', async ({ page }) => {
    await page.goto('/');

    const overflows = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );

    expect(overflows).toBe(false);
  });
});
