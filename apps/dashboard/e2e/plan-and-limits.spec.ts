import AxeBuilder from '@axe-core/playwright';

import { expect, STORAGE_STATE, test } from './support';

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const SHOTS = 'test-results/screenshots';

test.describe('the organisation’s plan and limits', () => {
  test.use({ storageState: STORAGE_STATE });

  test('shows the standing, the fee and each limit with what is used', async ({ page }) => {
    await page.goto('/settings?tab=plan');

    const tab = page.getByRole('tabpanel');

    await expect(tab.getByText('Trusted')).toBeVisible({ timeout: 20_000 });
    await expect(tab.getByText('1.5% + £0.35, at most £5.00 a ticket')).toBeVisible();
    await expect(tab.getByRole('meter', { name: 'Live events' })).toBeVisible();
    await expect(tab.getByText('Up to 150 on each event')).toBeVisible();
    await tab.screenshot({ path: `${SHOTS}/b2-plan-desktop.png` });

    const { violations } = await new AxeBuilder({ page })
      .withTags(WCAG_AA)
      .include('[role="tabpanel"]')
      .analyze();

    expect(violations.map(({ id, help }) => `${id}: ${help}`)).toEqual([]);
  });

  test('works at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/settings?tab=plan');
    await expect(page.getByRole('tabpanel').getByText('Trusted')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('tabpanel').screenshot({ path: `${SHOTS}/b2-plan-phone.png` });

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

    expect(overflow).toBeLessThanOrEqual(0);
  });
});
