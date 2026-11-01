import type { Page } from '@playwright/test';

import { expect, test, createEvent, openEvent, STORAGE_STATE } from './support';

test.use({ storageState: STORAGE_STATE });

const checklist = (page: Page) => page.getByRole('region', { name: 'Get ready to publish' });
const publishButton = (page: Page) => page.getByRole('button', { name: 'Publish', exact: true });

async function chooseRefundPolicy(page: Page) {
  await page.getByRole('button', { name: 'Choose a refund policy' }).click();

  const drawer = page.getByRole('dialog', { name: 'Edit event' });

  await drawer.getByRole('button', { name: /Refund policy/ }).click();
  await page.getByRole('option', { name: 'Refunds up to 14 days before' }).click();
  await drawer.getByRole('button', { name: 'Save changes' }).click();
  await expect(drawer).toBeHidden();
}

async function addTicket(page: Page, eventUrl: string) {
  await page.getByRole('link', { name: 'Tickets', exact: true }).click();
  await page.getByRole('button', { name: 'Gig or club night' }).click();
  await page.getByRole('button', { name: 'Add ticket to Tickets' }).click();

  const drawer = page.getByRole('dialog', { name: 'Add to Tickets' });

  await drawer.getByRole('textbox', { name: 'Name' }).fill('Standard');
  await drawer.getByLabel('Price (£)').fill('20');
  await drawer.getByLabel('Quantity').fill('100');
  await drawer.getByRole('button', { name: 'Add ticket' }).click();
  await expect(drawer).toBeHidden();
  await page.goto(eventUrl);
}

async function chooseFromMenu(page: Page, item: string) {
  await page.getByRole('button', { name: 'More event actions' }).click();
  await page.getByRole('menuitem', { name: item }).click();
}

async function readyEvent(page: Page, name: string) {
  await createEvent(page, name);

  const eventUrl = page.url();

  await expect(checklist(page)).toContainText('2 of 4 required steps done');
  await expect(publishButton(page)).toBeDisabled();

  await chooseRefundPolicy(page);
  await expect(checklist(page)).toContainText('3 of 4 required steps done');

  await addTicket(page, eventUrl);
  await expect(checklist(page)).toContainText('Everything needed is done');
  await expect(publishButton(page)).toBeEnabled();
}

test('an organiser follows the checklist, publishes, and can go back', async ({ page }) => {
  await readyEvent(page, `E2E Publish ${String(Date.now())}`);

  await publishButton(page).click();
  await expect(page.getByText('Your event is live')).toBeVisible();
  await expect(page.getByText('Published', { exact: true })).toBeVisible();
  await expect(checklist(page)).toBeHidden();

  await chooseFromMenu(page, 'Move back to draft');
  await page.getByRole('button', { name: 'Move to draft' }).click();
  await expect(checklist(page)).toBeVisible();
});

test('cancelling needs the event’s name, and is final', async ({ page }) => {
  const name = `E2E Cancel ${String(Date.now())}`;

  await readyEvent(page, name);
  await publishButton(page).click();
  await expect(page.getByText('Published', { exact: true })).toBeVisible();

  await chooseFromMenu(page, 'Cancel event');

  const confirm = page.getByRole('button', { name: 'Cancel event', exact: true });

  await expect(confirm).toBeDisabled();
  await page.getByLabel(`Type ${name} to confirm`).fill('the wrong name');
  await expect(confirm).toBeDisabled();
  await page.getByLabel(`Type ${name} to confirm`).fill(name);
  await confirm.click();

  await expect(page.getByText('This event is cancelled')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit event' })).toBeHidden();
  await expect(publishButton(page)).toBeHidden();
});

test('an archived draft leaves the list until asked for', async ({ page }) => {
  const name = `E2E Archive ${String(Date.now())}`;

  await createEvent(page, name);
  await chooseFromMenu(page, 'Archive event');
  await page.getByRole('button', { name: 'Archive event', exact: true }).click();
  await expect(page.getByText('This event is archived')).toBeVisible();

  await page.goto('/events');
  await expect(
    page.getByRole('button', { name: 'Riverside Festival 2027', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name, exact: true })).toBeHidden();
});

test('a published event with sales offers no way back to draft', async ({ page }) => {
  await openEvent(page, 'Riverside Festival 2027');
  await page.getByRole('button', { name: 'More event actions' }).click();

  await expect(page.getByRole('menuitem', { name: 'Cancel event' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Move back to draft' })).toBeHidden();
});
