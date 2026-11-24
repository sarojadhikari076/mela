import type { Locator, Page } from '@playwright/test';

import { expect, test, createEvent, openEvent, openEventTab, STORAGE_STATE } from './support';

test.use({ storageState: STORAGE_STATE });

/** Opens a new event's board with the Tickets and Merchandise columns from the gig starter. */
async function openBoard(page: Page, name: string) {
  await createEvent(page, name);
  await page.getByRole('link', { name: 'Tickets', exact: true }).click();
  await page.getByRole('button', { name: 'Gig or club night' }).click();
  await expect(page.getByRole('region', { name: 'Merchandise' })).toBeVisible();
}

async function addTicket(page: Page, column: string, name: string, price = '20', quantity = '100') {
  await page.getByRole('button', { name: `Add ticket to ${column}` }).click();

  const drawer = page.getByRole('dialog', { name: `Add to ${column}` });

  await drawer.getByRole('textbox', { name: 'Name' }).fill(name);
  await drawer.getByLabel('Price (£)').fill(price);
  await drawer.getByLabel('Quantity').fill(quantity);
  await drawer.getByRole('button', { name: 'Add ticket' }).click();
  await expect(drawer).toBeHidden();
  await expect(card(page, name)).toBeVisible();
}

const card = (page: Page, name: string) => page.getByTestId(`ticket-${name}`);

const namesIn = (column: Locator) => column.locator('[data-testid^="ticket-"]');

async function expectOrder(page: Page, column: string, names: string[]) {
  await expect
    .poll(() =>
      namesIn(page.getByRole('region', { name: column })).evaluateAll((cards) =>
        cards.map((element) => element.getAttribute('data-testid')?.replace('ticket-', '')),
      ),
    )
    .toEqual(names);
}

/** Moves in steps, because a single jump wouldn't pass the drag threshold or the collisions. */
async function drag(page: Page, from: Locator, to: Locator, offsetY = 0) {
  const start = await from.boundingBox();
  const end = await to.boundingBox();

  if (!start || !end) {
    throw new Error('Nothing to drag');
  }

  await page.mouse.move(start.x + start.width / 2, start.y + 16);
  await page.mouse.down();
  await page.mouse.move(start.x + start.width / 2, start.y + 30, { steps: 5 });
  await page.mouse.move(end.x + end.width / 2, end.y + offsetY, { steps: 15 });
  await page.mouse.move(end.x + end.width / 2, end.y + offsetY + 2, { steps: 3 });
  await page.mouse.up();
}

test('a new event starts from a set of categories, and shows the all-in price', async ({
  page,
}) => {
  await createEvent(page, `E2E Pricing ${String(Date.now())}`);
  await page.getByRole('link', { name: 'Tickets', exact: true }).click();

  await expect(
    page.getByRole('heading', { name: 'How do you want to sell this event?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Festival' }).click();

  for (const column of ['General admission', 'VIP', 'Camping', 'Parking', 'Merchandise']) {
    await expect(page.getByRole('region', { name: column })).toBeVisible();
  }

  await page.getByRole('button', { name: 'Add ticket to General admission' }).click();

  const drawer = page.getByRole('dialog', { name: 'Add to General admission' });

  await drawer.getByRole('textbox', { name: 'Name' }).fill('Weekend Pass');
  await drawer.getByLabel('Price (£)').fill('20');
  await drawer.getByLabel('Quantity').fill('500');
  await expect(drawer.getByText('Buyers pay £20.65. You receive £20.00')).toBeVisible();
  await drawer.getByRole('button', { name: 'Add ticket' }).click();
  await expect(drawer).toBeHidden();

  const ticket = card(page, 'Weekend Pass');

  await expect(ticket).toContainText('£20.65');
  await expect(ticket).toContainText('You get £20.00');
  await expect(ticket).toContainText('500 left of 500');
  await expect(ticket).toContainText('Ready');
});

test('the board explains fees in a tooltip, and its tools stay at the end of each row', async ({
  page,
}) => {
  await openEvent(page, 'Riverside Festival 2027');
  await page.getByRole('link', { name: 'Tickets', exact: true }).click();

  const parking = card(page, 'Weekend Parking');

  await expect(parking).toBeVisible();
  await expect(page.getByText(/processing fee/)).toBeHidden();
  await page.getByRole('button', { name: 'How fees work' }).focus();
  await page.getByRole('button', { name: 'How fees work' }).press('Shift+Tab');
  await page.keyboard.press('Tab');
  // Shift+Tab lands on the breadcrumb's event, whose card is a tooltip too while it closes (892).
  await expect(page.getByRole('tooltip').filter({ hasText: 'processing fee' })).toBeVisible();

  await parking.hover();

  const title = await parking.getByText('Weekend Parking').boundingBox();
  const price = await parking.getByText('£15.58').boundingBox();
  const handle = await page.getByRole('button', { name: 'Reorder Weekend Parking' }).boundingBox();

  expect(handle?.x).toBeGreaterThan((title?.x ?? 0) + (title?.width ?? 0));
  // The type icon starts the row, so the title sits one icon in and the handle never indents it.
  expect((title?.x ?? 0) - (price?.x ?? 0)).toBeLessThanOrEqual(24);
});

test('a free ticket hides the price and costs nothing', async ({ page }) => {
  await openBoard(page, `E2E Free ${String(Date.now())}`);
  await page.getByRole('button', { name: 'Add ticket to Tickets' }).click();

  const drawer = page.getByRole('dialog', { name: 'Add to Tickets' });

  await drawer.getByRole('textbox', { name: 'Name' }).fill('Guest');
  await drawer.getByText('Free', { exact: true }).click();

  await expect(drawer.getByLabel('Price (£)')).toBeHidden();
  await expect(drawer.getByText('Buyers pay £0.00')).toBeVisible();

  await drawer.getByLabel('Quantity').fill('20');
  await drawer.getByRole('button', { name: 'Add ticket' }).click();
  await expect(card(page, 'Guest')).toContainText('Free');
});

test('prices and limits are checked as they are typed', async ({ page }) => {
  await openBoard(page, `E2E Validation ${String(Date.now())}`);
  await page.getByRole('button', { name: 'Add ticket to Tickets' }).click();

  const drawer = page.getByRole('dialog', { name: 'Add to Tickets' });
  const price = drawer.getByLabel('Price (£)');
  const submit = drawer.getByRole('button', { name: 'Add ticket' });

  await drawer.getByRole('textbox', { name: 'Name' }).fill('Bad');
  await price.fill('12.345');
  await submit.click();
  await expect(drawer.getByText('Enter an amount, like 12.50')).toBeVisible();
  await expect(drawer.getByText('Say how many are available')).toBeVisible();

  await price.fill('0.10');
  await expect(drawer.getByText('Charge at least £0.50')).toBeVisible();
});

test('a problem in a collapsed section opens it', async ({ page }) => {
  await openBoard(page, `E2E Advanced ${String(Date.now())}`);
  await addTicket(page, 'Tickets', 'Pass');
  await card(page, 'Pass').getByRole('button', { name: 'Pass actions' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();

  const drawer = page.getByRole('dialog', { name: 'Edit ticket' });

  await drawer.getByRole('tab', { name: 'Sales rules' }).click();
  await drawer.getByRole('button', { name: /Order limits/ }).click();
  await drawer.getByLabel('Minimum per order').fill('5');
  await drawer.getByLabel('Maximum per order').fill('2');
  await drawer.getByRole('button', { name: /Order limits/ }).click();
  // Back on the first tab, so the refusal has both a tab and a section to open (decision 605).
  await drawer.getByRole('tab', { name: 'Ticket' }).click();
  await drawer.getByRole('button', { name: 'Save changes' }).click();

  await expect(drawer.getByText('Allow at least the minimum')).toBeVisible();
});

test('a ticket can be edited, and the new price is recalculated', async ({ page }) => {
  await openBoard(page, `E2E Edit ${String(Date.now())}`);
  await addTicket(page, 'Tickets', 'Day Pass');

  await card(page, 'Day Pass').getByRole('button', { name: 'Day Pass actions' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();

  const edit = page.getByRole('dialog', { name: 'Edit ticket' });

  await expect(edit.getByLabel('Price (£)')).toHaveValue('20.00');
  await expect(edit.getByLabel('Quantity')).toHaveValue('100');
  await edit.getByLabel('Price (£)').fill('30');
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(edit).toBeHidden();

  await expect(card(page, 'Day Pass')).toContainText('£30.80');
});

test('a card can be dragged between columns and stays there after a reload', async ({ page }) => {
  await openBoard(page, `E2E Drag ${String(Date.now())}`);
  await addTicket(page, 'Tickets', 'T-Shirt');

  await drag(page, card(page, 'T-Shirt'), page.getByRole('region', { name: 'Merchandise' }), 120);

  await expectOrder(page, 'Merchandise', ['T-Shirt']);
  await expect(page.getByRole('region', { name: 'Tickets' })).toContainText('No tickets yet');

  await page.reload();
  await expectOrder(page, 'Merchandise', ['T-Shirt']);
});

test('cards can be reordered within a column', async ({ page }) => {
  // Cards are taller since decision 746, so three no longer fit a column at 720px and the last
  // is scrolled out of it, where a press lands under the column and selects text instead.
  await page.setViewportSize({ width: 1280, height: 1000 });
  await openBoard(page, `E2E Reorder ${String(Date.now())}`);
  await addTicket(page, 'Tickets', 'First');
  await addTicket(page, 'Tickets', 'Second');
  await addTicket(page, 'Tickets', 'Third');

  await drag(page, card(page, 'Third'), card(page, 'First'), 8);
  await expectOrder(page, 'Tickets', ['Third', 'First', 'Second']);

  await page.reload();
  await expectOrder(page, 'Tickets', ['Third', 'First', 'Second']);
});

test('cards move with the arrow keys, keeping focus and saying what happened', async ({ page }) => {
  await openBoard(page, `E2E Keyboard ${String(Date.now())}`);
  await addTicket(page, 'Tickets', 'First');
  await addTicket(page, 'Tickets', 'Second');

  const handle = page.getByRole('button', { name: 'Reorder Second' });

  await handle.focus();
  await page.keyboard.press('ArrowUp');
  await expectOrder(page, 'Tickets', ['Second', 'First']);
  await expect(page.getByTestId('board-announcement')).toHaveText(
    'Second moved to position 1 in Tickets.',
  );
  await expect(handle).toBeFocused();

  await page.keyboard.press('ArrowRight');
  await expectOrder(page, 'Merchandise', ['Second']);
  await expectOrder(page, 'Tickets', ['First']);
  await expect(handle).toBeFocused();

  await page.reload();
  await expectOrder(page, 'Merchandise', ['Second']);
});

test('columns can be reordered, and a drag can be cancelled', async ({ page }) => {
  await openBoard(page, `E2E Columns ${String(Date.now())}`);

  const titles = () => page.getByRole('heading', { level: 3 }).allTextContents();
  const access = page.getByRole('button', { name: 'Reorder Access' });

  await expect.poll(titles).toEqual(['Tickets', 'Merchandise', 'Access']);

  const box = await access.boundingBox();

  await page.mouse.move((box?.x ?? 0) + 4, (box?.y ?? 0) + 4);
  await page.mouse.down();
  await page.mouse.move((box?.x ?? 0) - 340, (box?.y ?? 0) + 8, { steps: 15 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect.poll(titles).toEqual(['Tickets', 'Merchandise', 'Access']);

  // Set up before the key, because the board moves the column optimistically: the order on screen
  // and the focus assertion below both pass before anything has been written, so reloading on the
  // strength of them would race the save.
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'PUT' &&
      response.url().endsWith('/ticket-categories/order') &&
      response.ok(),
  );

  await access.focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(titles).toEqual(['Tickets', 'Access', 'Merchandise']);
  await expect(access).toBeFocused();
  await saved;

  await page.reload();
  await expect.poll(titles).toEqual(['Tickets', 'Access', 'Merchandise']);

  const moved = await page.getByRole('button', { name: 'Reorder Merchandise' }).boundingBox();
  const target = await page.getByRole('region', { name: 'Tickets' }).boundingBox();

  await page.mouse.move((moved?.x ?? 0) + 4, (moved?.y ?? 0) + 4);
  await page.mouse.down();
  await page.mouse.move((target?.x ?? 0) + 40, (target?.y ?? 0) + 20, { steps: 25 });
  await page.mouse.up();
  await expect.poll(titles).toEqual(['Merchandise', 'Tickets', 'Access']);
});

test('a menu moves a card, for phones and anyone who would rather not drag', async ({ page }) => {
  await openBoard(page, `E2E Move ${String(Date.now())}`);
  await addTicket(page, 'Tickets', 'Hoodie');

  await card(page, 'Hoodie').getByRole('button', { name: 'Hoodie actions' }).click();
  await page.getByRole('menuitem', { name: 'Merchandise' }).click();

  await expectOrder(page, 'Merchandise', ['Hoodie']);
  await page.reload();
  await expectOrder(page, 'Merchandise', ['Hoodie']);
});

test('a ticket can be paused, copied and archived', async ({ page }) => {
  await openBoard(page, `E2E Status ${String(Date.now())}`);
  await addTicket(page, 'Tickets', 'Tier 1');

  const open = async (name: string, action: string) => {
    await card(page, name)
      .getByRole('button', { name: `${name} actions` })
      .click();
    await page.getByRole('menuitem', { name: action }).click();
  };

  await open('Tier 1', 'Pause sales');
  await expect(card(page, 'Tier 1')).toContainText('Paused');

  await open('Tier 1', 'Make live');
  await expect(card(page, 'Tier 1')).toContainText('Ready');

  await open('Tier 1', 'Duplicate');
  await expect(card(page, 'Tier 1 (copy)')).toContainText('Draft');

  // Archiving stops sales at once, so it asks first (decision 1069).
  await open('Tier 1 (copy)', 'Archive');
  await page.getByRole('button', { name: 'Archive ticket' }).click();
  await expect(card(page, 'Tier 1 (copy)')).toBeHidden();

  await page.getByRole('button', { name: 'Filter by status' }).click();
  await page.getByRole('option', { name: 'Archived' }).click();
  await expect(card(page, 'Tier 1 (copy)')).toBeVisible();
  await expect(card(page, 'Tier 1')).toBeHidden();
});

test('only empty categories can be removed', async ({ page }) => {
  await openBoard(page, `E2E Category ${String(Date.now())}`);
  await addTicket(page, 'Tickets', 'Pass');

  await page.getByRole('button', { name: 'Tickets options' }).click();
  await expect(page.getByRole('menuitem', { name: 'Move its tickets to remove' })).toBeDisabled();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Access options' }).click();
  await page.getByRole('menuitem', { name: 'Remove category' }).click();
  // A removed category doesn't come back, so it asks first (decision 1069).
  await page.getByRole('button', { name: 'Remove category' }).click();
  await expect(page.getByRole('region', { name: 'Access' })).toBeHidden();
});

test('searching filters the board and turns dragging off', async ({ page }) => {
  await openBoard(page, `E2E Search ${String(Date.now())}`);
  await addTicket(page, 'Tickets', 'Standing');
  await addTicket(page, 'Tickets', 'Balcony');

  await page.getByRole('searchbox', { name: 'Search tickets' }).fill('bal');

  await expect(card(page, 'Balcony')).toBeVisible();
  await expect(card(page, 'Standing')).toBeHidden();
  await expect(page.getByText('Clear the search and filter to drag tickets.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reorder Balcony' })).toBeHidden();
});

test('a release waits for the ticket before it', async ({ page }) => {
  await openBoard(page, `E2E Release ${String(Date.now())}`);
  await addTicket(page, 'Tickets', 'Early Bird');

  await page.getByRole('button', { name: 'Add ticket to Tickets' }).click();

  const drawer = page.getByRole('dialog', { name: 'Add to Tickets' });

  await drawer.getByRole('textbox', { name: 'Name' }).fill('Standard');
  await drawer.getByLabel('Price (£)').fill('30');
  await drawer.getByLabel('Quantity').fill('100');
  await drawer.getByRole('tab', { name: 'Sales rules' }).click();
  await drawer.getByRole('button', { name: /Release after/ }).click();
  await page.getByRole('option', { name: 'Early Bird' }).click();
  await drawer.getByRole('button', { name: 'Add ticket' }).click();
  await expect(drawer).toBeHidden();

  await expect(card(page, 'Standard')).toContainText('Waiting');
  await expect(card(page, 'Standard')).toContainText('After Early Bird ends');
});

test('the board fills the window, and only columns scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 620 });
  await openEvent(page, 'Riverside Festival 2027');
  await openEventTab(page, 'Tickets');

  const column = page.getByRole('region', { name: 'General admission' });
  const add = page.getByRole('button', { name: 'Add ticket to General admission' });
  // Each card's title is a heading too (decision 740), so the column's own is named.
  const heading = column.getByRole('heading', { level: 3, name: 'General admission' });

  await expect(add).toBeInViewport();
  await expect(heading).toBeInViewport();

  const scroll = await page.getByRole('main').evaluate((main) => ({
    page: main.scrollHeight - main.clientHeight,
  }));

  expect(scroll.page).toBeLessThanOrEqual(0);

  const list = column.locator('[data-testid^="ticket-"]').first().locator('..');

  expect(await list.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);

  await list.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(page.getByTestId('ticket-Sunday Day Pass')).toBeInViewport();
  await expect(add).toBeInViewport();
  await expect(heading).toBeInViewport();
});

test('shared capacity is managed on its own page', async ({ page }) => {
  await createEvent(page, `E2E Capacity ${String(Date.now())}`);
  await openEventTab(page, 'Tickets', 'Capacity');

  await page.getByRole('button', { name: 'Add pool' }).click();

  const add = page.getByRole('dialog', { name: 'Add capacity pool' });

  await add.getByLabel('Name').fill('General admission');
  await add.getByLabel('Capacity').fill('10');
  await add.getByRole('button', { name: 'Add pool' }).click();
  await expect(add).toBeHidden();

  await page.getByRole('button', { name: 'Edit General admission' }).click();

  const dialog = page.getByRole('dialog', { name: 'Edit capacity pool' });

  await dialog.getByLabel('Capacity').fill('not a number');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog.getByText('Enter a whole number')).toBeVisible();

  await dialog.getByLabel('Capacity').fill('25');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByRole('row', { name: /General admission/ })).toContainText('25');
});

test('a ticket opens with its figures, and its editor is one step on', async ({ page }) => {
  await openEvent(page, 'Riverside Festival 2027');
  await page.getByRole('link', { name: 'Tickets', exact: true }).click();
  await page.getByRole('button', { name: 'Weekend Pass', exact: true }).click();

  const details = page.getByRole('dialog', { name: 'Weekend Pass' });

  await expect(details.getByTestId('ticket-sales-loading')).toBeHidden();
  await expect(details.getByText('Revenue')).toBeVisible();
  await expect(details.getByText('Orders', { exact: true })).toBeVisible();
  await expect(details.getByRole('region', { name: 'Latest orders' })).toContainText('ML-');
  await expect(details).toContainText('shared with other tickets');

  await details.getByRole('button', { name: 'Edit ticket' }).click();
  await expect(page.getByRole('dialog', { name: 'Edit ticket' })).toBeVisible();
});

test('the board scrolls sideways with the pointer over a ticket', async ({ page }) => {
  await openEvent(page, 'Riverside Festival 2027');
  await page.getByRole('link', { name: 'Tickets', exact: true }).click();

  const card = page.getByTestId('ticket-Weekend Pass');

  await card.hover();
  await page.mouse.wheel(300, 0);
  await expect
    .poll(() =>
      card.evaluate((element) => element.closest('[data-board-scroller]')?.scrollLeft ?? 0),
    )
    .toBeGreaterThan(0);
});
