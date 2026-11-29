import { signUpAndConfirm } from './sign-up';
import { expect, test } from './support';

/**
 * The dashboard has no personal workspace (ADR 0015): someone signed in with no organisation is
 * asked what their business does, and pointed to Mela for their own functions and tickets.
 */
test.use({ storageState: { cookies: [], origins: [] } });

test('a person with no organisation lands on Welcome, and has no Mine', async ({ page }) => {
  await signUpAndConfirm(page, {
    name: 'Sita Shrestha',
    email: `e2e-welcome-${String(Date.now())}@example.com`,
  });

  await expect(
    page.getByRole('heading', { level: 1, name: 'Welcome to Mela, Sita' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What does your business do?' })).toBeVisible();

  // Each kind of business goes on to set one up; offering a service waits on the list.
  await expect(page.getByRole('link', { name: /^Sell tickets/ })).toHaveAttribute(
    'href',
    /\/organizations\/new\?offers=TICKETS/,
  );
  await expect(page.getByRole('link', { name: /^Run a party palace or venue/ })).toHaveAttribute(
    'href',
    /\/organizations\/new\?offers=VENUE/,
  );
  await expect(page.getByRole('link', { name: /^Offer your services/ })).toContainText('Soon');

  // Their own functions and tickets are Mela's, on the storefront.
  await expect(page.getByRole('link', { name: 'Open Mela' })).toHaveAttribute('href', /\/me$/);

  // Any page of an organisation's sends them here, and the old workspace is gone.
  await page.goto('/events');
  await expect(page).toHaveURL('/welcome');
  await page.goto('/mine');
  await expect(page.getByRole('heading', { name: /not found|can.t find/i })).toBeVisible();

  // The way to set one up still works from here.
  await page.goto('/welcome');
  await page.getByRole('link', { name: /^Run a party palace or venue/ }).click();
  await expect(page).toHaveURL(/\/organizations\/new\?offers=VENUE/);
});
