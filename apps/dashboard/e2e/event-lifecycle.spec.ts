import type { Locator, Page } from '@playwright/test';

import {
  chooseFromMenu,
  createEvent,
  expect,
  fillDateTime,
  openEvent,
  STORAGE_STATE,
  test,
} from './support';

test.use({ storageState: STORAGE_STATE });

const checklist = (page: Page) => page.getByRole('region', { name: 'Get ready to publish' });
const publishButton = (page: Page) => page.getByRole('button', { name: 'Publish', exact: true });

/**
 * A new event starts with a refund policy and no description (decision 764), so describing it is
 * the required step the checklist still asks for.
 */
async function describeEvent(page: Page) {
  const overview = page.url();

  await checklist(page)
    .getByRole('link', { name: /Describe your event/ })
    .click();
  await expect(page).toHaveURL(/\/settings\?tab=details$/);

  await page.getByLabel('Description').fill('An evening by the river.');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Event saved')).toBeVisible();
  await page.goto(overview);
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

/** Publishing asks first, then offers the event's link to share (decision 764). */
async function publish(page: Page, name: string) {
  await publishButton(page).click();
  await page
    .getByRole('alertdialog', { name: `Publish ${name}?` })
    .getByRole('button', { name: 'Publish' })
    .click();
  await page
    .getByRole('dialog', { name: `${name} is on sale` })
    .getByRole('button', { name: 'Done' })
    .click();
  await expect(page.getByText('Published', { exact: true }).first()).toBeVisible();
}

/**
 * The sheet an action opened, found by a control inside it, once it has come to rest: one pressed
 * or typed into while it slides in is swiped shut (doc 11, "Traps").
 */
async function sheetWith(page: Page, inside: Locator): Promise<Locator> {
  const sheet = page.getByRole('dialog').or(page.getByRole('alertdialog')).filter({ has: inside });

  await expect(sheet).toBeInViewport({ ratio: 1 });

  return sheet;
}

/** The event's own menu, pressed again until it opens, as a press before it hydrates is lost. */
async function chooseFromEventMenu(page: Page, item: string) {
  await chooseFromMenu(page, 'More event actions', item);
}

async function readyEvent(page: Page, name: string) {
  await createEvent(page, name);

  const eventUrl = page.url();

  await expect(checklist(page)).toContainText('2 of 4 required steps done');
  await expect(publishButton(page)).toBeDisabled();

  await describeEvent(page);
  await expect(checklist(page)).toContainText('3 of 4 required steps done');

  await addTicket(page, eventUrl);
  await expect(checklist(page)).toContainText('Everything needed is done');
  await expect(publishButton(page)).toBeEnabled();
}

test('an event is scheduled, moved and cancelled', async ({ page }) => {
  const name = `E2E Schedule ${String(Date.now())}`;

  await readyEvent(page, name);
  await chooseFromEventMenu(page, 'Schedule publish');

  const dialog = page.getByRole('dialog', { name: 'Schedule publish' });

  await expect(dialog).toBeInViewport({ ratio: 1 });
  await fillDateTime(page, 'Publish at', '010120200900');
  await dialog.getByRole('button', { name: 'Schedule publish' }).click();
  await expect(dialog.getByText('Choose a time in the future')).toBeVisible();

  await fillDateTime(page, 'Publish at', '010620270900');
  await dialog.getByRole('button', { name: 'Schedule publish' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Scheduled', { exact: true })).toBeVisible();
  await expect(page.getByText('This event is scheduled')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish now' })).toBeEnabled();

  await page.getByRole('button', { name: 'Change time' }).click();
  await fillDateTime(page, 'Publish at', '020620270900');
  await dialog.getByRole('button', { name: 'Schedule publish' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('2 Jun 2027', { exact: false })).toBeVisible();

  await page.getByRole('button', { name: 'Cancel schedule' }).click();
  await expect(page.getByText('This event is scheduled')).toBeHidden();
  await expect(publishButton(page)).toBeEnabled();

  await page.goto('/audit-log?category=EVENTS');
  await expect(page.getByText(`Cancelled the scheduled publish of ${name}`)).toBeVisible();
});

test('an organiser follows the checklist, publishes, and can go back', async ({ page }) => {
  const name = `E2E Publish ${String(Date.now())}`;

  await readyEvent(page, name);
  await publish(page, name);
  await expect(checklist(page)).toBeHidden();
  // Publishing refreshes the page behind the dialog it closes; a refresh landing while the next
  // confirmation is open closed it on CI's runners, so the page is loaded fresh first.
  await page.reload();

  await chooseFromEventMenu(page, 'Move back to draft');

  // A sheet pressed before it comes to rest is swiped shut (doc 11, "Traps").
  const confirm = page.getByRole('alertdialog', { name: 'Move back to draft?' });

  await expect(confirm).toBeInViewport({ ratio: 1 });
  await confirm.getByRole('button', { name: 'Move to draft' }).click();
  await expect(checklist(page)).toBeVisible();
});

test('cancelling needs the event’s name, and is final', async ({ page }) => {
  const name = `E2E Cancel ${String(Date.now())}`;

  await readyEvent(page, name);
  await publish(page, name);
  // Fresh, so the refresh publishing starts can't close the confirmation (see above).
  await page.reload();

  await chooseFromEventMenu(page, 'Cancel event');

  const typed = page.getByLabel(`Type ${name} to confirm`);
  const sheet = await sheetWith(page, typed);
  const confirm = sheet.getByRole('button', { name: 'Cancel event', exact: true });

  await expect(confirm).toBeDisabled();
  await typed.fill('the wrong name');
  await expect(confirm).toBeDisabled();
  await typed.fill(name);
  await confirm.click();

  await expect(page.getByText('This event is cancelled')).toBeVisible();
  await expect(publishButton(page)).toBeHidden();
});

test('an archived draft leaves the list until asked for', async ({ page }) => {
  const name = `E2E Archive ${String(Date.now())}`;

  await createEvent(page, name);
  await chooseFromEventMenu(page, 'Archive event');
  await (
    await sheetWith(page, page.getByRole('button', { name: 'Archive event', exact: true }))
  )
    .getByRole('button', { name: 'Archive event', exact: true })
    .click();
  await expect(page.getByText('This event is archived')).toBeVisible();

  await page.goto('/events');
  await expect(
    page.getByRole('link', { name: 'Riverside Festival 2027', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name, exact: true })).toBeHidden();
});

test('an event duplicates into a clean draft for next year', async ({ page }) => {
  await openEvent(page, 'Riverside Festival 2027');

  // Seeded orders can be refunded or cancelled by hand while testing, so read the figure first.
  const siteCapacity = page
    .getByRole('region', { name: 'Capacity' })
    .getByRole('img', { name: /^Site capacity: [\d,]+ sold/ });
  const soldBefore = /Site capacity: ([\d,]+) sold/.exec(
    (await siteCapacity.getAttribute('aria-label')) ?? '',
  )?.[1];

  expect(soldBefore).toMatch(/^[1-9]/);
  await chooseFromEventMenu(page, 'Duplicate event');

  const dialog = page.getByRole('dialog', { name: 'Duplicate event' });
  const name = `E2E Duplicate ${String(Date.now())}`;

  await expect(dialog).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByLabel('Event name')).toHaveValue('Riverside Festival 2028');
  await dialog.getByLabel('Event name').fill(name);
  await dialog.getByRole('button', { name: 'Duplicate event' }).click();

  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
  await expect(page.getByText('Draft', { exact: true })).toBeVisible();
  await expect(page.getByText('2 Jul 2028, 16:00 BST').first()).toBeVisible();
  // A draft shows its tickets and what is left to publish, with no figures of zero (746).
  await expect(page.getByRole('region', { name: 'Tickets by category' })).toContainText(
    'Weekend Pass',
  );
  await expect(page.getByRole('region', { name: 'Capacity' })).toBeHidden();

  // The original is untouched.
  await openEvent(page, 'Riverside Festival 2027');
  await expect(page.getByText('of 5,000 · Site capacity')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Capacity' }).getByRole('img', {
      name: new RegExp(`^Site capacity: ${soldBefore ?? ''} sold`),
    }),
  ).toBeVisible();
});

test('a cancelled or archived event can still be duplicated', async ({ page }) => {
  await createEvent(page, `E2E Old Edition ${String(Date.now())}`);
  await chooseFromEventMenu(page, 'Archive event');
  await (
    await sheetWith(page, page.getByRole('button', { name: 'Archive event', exact: true }))
  )
    .getByRole('button', { name: 'Archive event', exact: true })
    .click();
  await expect(page.getByText('This event is archived')).toBeVisible();

  await page.getByRole('button', { name: 'More event actions' }).click();
  await expect(page.getByRole('menuitem', { name: 'Duplicate event' })).toBeVisible();
});

test('a published event with sales offers no way back to draft', async ({ page }) => {
  await openEvent(page, 'Riverside Festival 2027');
  await page.getByRole('button', { name: 'More event actions' }).click();

  await expect(page.getByRole('menuitem', { name: 'Cancel event' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Move back to draft' })).toBeHidden();
});
