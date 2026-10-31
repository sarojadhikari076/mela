import { expect, type Page } from '@playwright/test';

export const STORAGE_STATE = '.playwright/organiser.json';
export const NAME = 'Playwright Organiser';
export const PASSWORD = 'e2e-only-test-password';

export function organiserEmail(): string {
  const email = process.env.E2E_EMAIL;

  if (!email) {
    throw new Error('E2E_EMAIL is not set');
  }

  return email;
}

/** Unique per run, because the web address it produces is unique across the platform. */
export function organizationName(): string {
  return `Riverside ${organiserEmail().replace(/\D/g, '')}`;
}

/** Types into a segmented date field: day, month, year, hour, minute. */
export async function fillDateTime(page: Page, label: string, digits: string) {
  await page.getByRole('group', { name: label }).getByRole('spinbutton').first().click();
  await page.keyboard.type(digits);
}

export async function fillEvent(page: Page, name: string) {
  await page.getByLabel('Event name').fill(name);
  await page.getByLabel('Description').fill('Three days by the river.');
  await fillDateTime(page, 'Starts', '020720271900');
  await fillDateTime(page, 'Ends', '040720272200');
  await page.getByLabel('Venue').fill('Riverside Park');
  await page.getByLabel('Address').fill('1 River Road');
  await page.getByLabel('City').fill('Bristol');
}

export async function createEvent(page: Page, name: string) {
  await page.goto('/events/new');
  await fillEvent(page, name);
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}
