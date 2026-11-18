import type { Page } from '@playwright/test';

import {
  expect,
  test,
  createEvent,
  fillDateTime,
  fillEvent,
  followLink,
  openEvent,
  STORAGE_STATE,
  submitEvent,
  openEventTab,
} from './support';

test.use({ storageState: STORAGE_STATE });

async function openEditor(page: Page, tab: string) {
  await openEventTab(page, 'Settings');
  await expect(page).toHaveURL(/\/settings/);
  await page.getByRole('tab', { name: tab }).click();

  return page.getByRole('main');
}

test('an organiser creates a draft from the list, and it appears in it', async ({ page }) => {
  const name = `E2E Festival ${String(Date.now())}`;

  await page.goto('/events');
  // A link to a page of its own, not a drawer: creating an event is a form with three steps and
  // an address, so it can be reloaded, shared and backed out of.
  await page.getByRole('link', { name: 'Create event' }).click();
  await expect(page).toHaveURL(/\/events\/new$/);
  await expect(page.getByText('Step 1 of 3', { exact: true })).toBeVisible();

  await fillEvent(page, name);
  await submitEvent(page);

  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('Draft', { exact: true })).toBeVisible();

  await page.goto('/events');
  await page.getByRole('radio', { name: 'Table view' }).click();

  const row = page.getByRole('row', { name: new RegExp(name) });

  await expect(row).toContainText('2 Jul 2027, 19:00 BST');
  await expect(row).toContainText('Riverside Park, Bristol');
  await expect(row).toContainText('Draft');
});

// 2.4 and 2.5: a new draft opens on its first ticket, and publishing ends on what to share.
test('a new event takes its first ticket in a sheet, then publishes to a share sheet', async ({
  page,
}) => {
  const name = `E2E First Sale ${String(Date.now())}`;

  await page.goto('/events/new');
  await fillEvent(page, name);

  const main = page.getByRole('main');

  await main.getByRole('button', { name: 'Next' }).click();
  // Every selling answer has a default -- the refund policy is the newest event's -- so the
  // draft is one press away.
  await expect(
    page.getByRole('radiogroup', { name: 'Refund policy' }).getByRole('radio', { checked: true }),
  ).toHaveCount(1);
  await main.getByRole('button', { name: 'Create draft' }).click();

  const sheet = page.getByRole('dialog', { name: 'Add your first ticket' });

  await expect(sheet.getByLabel('Ticket name')).toHaveValue('General admission');
  await expect(sheet.getByLabel('How many?')).toHaveValue('100');
  await sheet.getByLabel('Price').fill('20');
  await expect(sheet.getByText(/^Buyers pay £/)).toBeVisible();
  await sheet.getByRole('button', { name: 'Add ticket' }).click();
  await expect(page.getByText('Ticket added')).toBeVisible();
  await expect(page).not.toHaveURL(/new=1/);

  // What buyers read is asked on the event, not in the three steps; publishing needs it.
  await openEditor(page, 'Details');
  await page.getByLabel('Description').fill('An evening by the river.');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Event saved')).toBeVisible();
  await openEvent(page, name);

  await main.getByRole('button', { name: 'Publish' }).click();

  const confirm = page.getByRole('alertdialog', { name: `Publish ${name}?` });

  await expect(confirm).toContainText('Tickets go on sale at');
  await confirm.getByRole('button', { name: 'Publish' }).click();

  const shared = page.getByRole('dialog', { name: `${name} is on sale` });

  await expect(shared.getByLabel('Event link')).toHaveValue(/\/e\/e2e-first-sale-\d+$/);
  await expect(shared.getByRole('link', { name: 'WhatsApp' })).toBeVisible();
  await expect(shared.getByRole('img', { name: `QR code for ${name}` })).toBeVisible();
  await shared.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('Published', { exact: true }).first()).toBeVisible();
});

test('the list remembers its view and can be searched and filtered', async ({ page }) => {
  await page.goto('/events');

  const table = page.getByRole('grid', { name: 'Events' });

  await expect(table).toBeHidden();
  await expect(async () => {
    await page.getByRole('radio', { name: 'Table view' }).click();
    await expect(table).toBeVisible({ timeout: 1_000 });
  }).toPass();

  await page.reload();
  await expect(table).toBeVisible();

  await page.getByRole('radio', { name: 'Card view' }).click();
  await expect(table).toBeHidden();

  await page.getByRole('searchbox', { name: 'Search events' }).fill('bath');
  await expect(page).toHaveURL(/q=bath/);
  await expect(page.getByRole('link', { name: 'Moonlight Jazz Night', exact: true })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Riverside Festival 2027', exact: true }),
  ).toBeHidden();

  await page.getByRole('searchbox', { name: 'Search events' }).fill('nothing like this');
  await expect(page.getByText('No events match')).toBeVisible();
});

test('a card opens the event, and its menu goes to its settings', async ({ page }) => {
  await page.goto('/events');

  await expect(async () => {
    await page.getByRole('button', { name: 'Community Picnic actions' }).click();
    await page.getByRole('menuitem', { name: 'Edit details' }).click({ timeout: 1_000 });
  }).toPass();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByLabel('Event name')).toHaveValue('Community Picnic');

  await page.goto('/events');
  await page.getByRole('link', { name: 'Community Picnic', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Community Picnic' })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('the form explains what is missing or wrong, on the step it is missing from', async ({
  page,
}) => {
  await page.goto('/events/new');

  const main = page.getByRole('main');

  // Next checks this step only, so an empty name stops it here rather than listing every fault
  // in the form at once.
  await main.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Enter the event name')).toBeVisible();
  await expect(page.getByText('Step 1 of 3', { exact: true })).toBeVisible();

  // The form revalidates on blur (`mode: 'onTouched'`), so leave the field before asking to move
  // on -- a filled box the form has not been told about yet is still an empty one to it.
  await page.getByLabel('Event name').fill(`E2E Checks ${String(Date.now())}`);
  await page.getByLabel('Event name').press('Tab');
  await main.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Step 2 of 3', { exact: true })).toBeVisible();

  await main.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Choose when the event starts')).toBeVisible();
  // The venue says what it needs on the field itself (UX-3).
  await expect(page.getByText('Enter the venue name')).toBeVisible();

  await fillDateTime(page, 'Starts', '020720271900');
  await fillDateTime(page, 'Ends', '010720271900');
  await main.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByText('End the event after it starts')).toBeVisible();
});

test('times stay as typed in the event timezone', async ({ page }) => {
  const name = `E2E Paris ${String(Date.now())}`;

  await page.goto('/events/new');
  await fillEvent(page, name);
  // The zone is derived and shown as a line; Change opens the list.
  await page.getByRole('button', { name: 'Change the timezone' }).click();
  await page
    .getByRole('group')
    .filter({ hasText: /^London/ })
    .click();
  await page.getByRole('searchbox', { name: 'Search timezones' }).fill('Paris');
  await page.getByRole('option', { name: /^Paris/ }).click();
  await submitEvent(page);
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('19:00 CEST');

  // The form still reads 19:00, because 19:00 in Paris was stored, not 19:00 in London.
  const editor = await openEditor(page, 'Date and place');
  const starts = editor.getByRole('group', { name: 'Starts' });

  await expect(starts.getByRole('spinbutton', { name: /hour/i })).toHaveText('19');
});

test('saving an edit updates the overview, and the form saves again', async ({ page }) => {
  const name = `E2E Editable ${String(Date.now())}`;

  await createEvent(page, name);

  const editor = await openEditor(page, 'Date and place');

  // Twice from one form: the first save hands it the event's new version, or the second would be
  // refused as somebody else's change.
  for (const city of ['Bath', 'Leeds']) {
    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        /\/v1\/organizations\/[^/]+\/events\/[^/]+$/.test(response.url()),
    );

    await editor.getByRole('textbox', { name: /^City/ }).fill(city);
    await editor.getByRole('button', { name: 'Save changes' }).click();
    expect((await saved).ok()).toBe(true);
    await expect(page.getByText('Event saved').first()).toBeVisible();
  }

  // The date and place are in the event's header, which is the overview's.
  await followLink(
    page,
    page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name, exact: true }),
  );
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByRole('main').getByText(', Leeds').first()).toBeVisible();
});

test('a second tab that saves late is told, and nothing is overwritten', async ({
  page,
  context,
}) => {
  const name = `E2E Conflict ${String(Date.now())}`;

  await createEvent(page, name);

  const stale = await context.newPage();

  await stale.goto(page.url());

  const staleEditor = await openEditor(stale, 'Date and place');

  await expect(staleEditor.getByRole('textbox', { name: /^City/ })).toHaveValue('Bristol');

  const editor = await openEditor(page, 'Date and place');

  await editor.getByRole('textbox', { name: /^City/ }).fill('Bath');
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Event saved')).toBeVisible();

  await staleEditor.getByRole('textbox', { name: /^City/ }).fill('Leeds');
  await staleEditor.getByRole('button', { name: 'Save changes' }).click();
  await expect(stale.getByText('Someone else changed this event.')).toBeVisible();

  // Read again from the server, the form still holds the first tab's city.
  await page.reload();
  await expect(page.getByRole('main').getByRole('textbox', { name: /^City/ })).toHaveValue('Bath');
});

test('a problem on a tab that is out of sight opens that tab', async ({ page }) => {
  await openEvent(page, 'Community Picnic');
  await openEventTab(page, 'Settings');
  await page.getByLabel('Event name').fill('');
  await page.getByRole('tab', { name: 'Sales rules' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();

  await expect(page).toHaveURL(/tab=details/);
  await expect(page.getByText('Enter the event name')).toBeVisible();
});

test('a live event shows its sales, capacity and what comes next', async ({ page }) => {
  await openEvent(page, 'Riverside Festival 2027');

  // Tickets share pools and Camping overlaps Site capacity, so these must never be added together.
  await expect(page.getByText('Sold', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('of 5,000 · Site capacity')).toBeVisible();

  const capacity = page.getByRole('region', { name: 'Capacity' });

  // Seeded orders can be refunded or cancelled by hand while testing, so the exact figure isn't fixed.
  await expect(capacity).toContainText(/[1-9][\d,]* of 5,000/);
  await expect(capacity).toContainText(/[1-9][\d,]* of 800/);

  // The bars are real HTML with their numbers in words, and the chart draws in the browser.
  await expect(
    capacity.getByRole('img', { name: /Site capacity: [1-9][\d,]* sold/ }),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: 'Top sellers' })).toContainText('VIP Weekend');
  await expect(
    page.getByRole('region', { name: 'Sales over time' }).locator('.recharts-area-curve'),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: 'Coming up' })).toContainText('Event starts');
  await expect(page.getByText('Needs your attention')).toBeVisible();
});

test('a new event’s overview starts with its first ticket', async ({ page }) => {
  await createEvent(page, `E2E Empty Overview ${String(Date.now())}`);

  await expect(page.getByRole('heading', { name: 'No tickets yet' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Add tickets' })).toBeVisible();
});

test('an unknown event shows a helpful page inside the dashboard', async ({ page }) => {
  await page.goto('/events/019a3f0e-0000-7000-8000-000000000000');

  await expect(page.getByText("We couldn't find that event")).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
});
