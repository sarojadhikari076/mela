import { expect, openEvent, openEventTab, test, STORAGE_STATE, type Page } from './support';

/*
 * An event's pages: its sections under the sidebar's event select, a section's pages as tabs,
 * the event's menu beside the select, and the header only its overview has (decisions 890, 891).
 */

test.use({ storageState: STORAGE_STATE });

test('the sidebar holds an event’s sections under its select, and Finance its tabs', async ({
  page,
}) => {
  await openEvent(page, 'Moonlight Jazz Night');

  const nav = page.getByRole('navigation', { name: 'Main' });
  const sections = page.getByRole('navigation', { name: 'Event pages' });

  // Six sections in the sidebar, the pages of one as tabs on its page (decision 890).
  await expect(sections.getByRole('link')).toHaveText([
    'Overview',
    'Tickets',
    'Orders',
    'People',
    'Event day',
    'Settings',
  ]);
  await expect(sections.getByRole('link', { name: 'Overview' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  // Inside an event its section is the page's link, so Events isn't marked as well.
  await expect(nav.getByRole('link', { name: 'Events', exact: true })).not.toHaveAttribute(
    'aria-current',
  );
  await expect(nav.getByRole('link', { name: 'Capacity' })).toHaveCount(0);

  await nav.getByRole('link', { name: 'Finance', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Finance pages' })
    .getByRole('link', { name: 'Payouts' })
    .click();
  await expect(page).toHaveURL('/payouts');
  await expect(nav.getByRole('link', { name: 'Finance', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('an event stays in the sidebar on pages outside it', async ({ page }) => {
  await openEvent(page, 'Moonlight Jazz Night');

  const nav = page.getByRole('navigation', { name: 'Main' });
  // The organisation's picker sits above the navigation, so this is the event's.
  const picker = nav.locator('[data-slot="autocomplete-trigger"]');

  await nav.getByRole('link', { name: 'Finance', exact: true }).click();
  await expect(page).toHaveURL('/finance');
  await expect(picker).toContainText('Moonlight Jazz Night');
  await expect(
    page.getByRole('navigation', { name: 'Event pages' }).getByRole('link', { name: 'People' }),
  ).toBeVisible();

  await page.reload();
  await expect(picker).toContainText('Moonlight Jazz Night');
});

test('the event select switches event, and stays on the same kind of page', async ({ page }) => {
  await openEvent(page, 'Moonlight Jazz Night');
  await openEventTab(page, 'Tickets', 'Capacity');
  await expect(page).toHaveURL(/\/capacity$/);

  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('group')
    .filter({ hasText: 'Moonlight Jazz Night' })
    .click();
  await page.getByRole('searchbox', { name: 'Search events' }).fill('river');
  await page.getByRole('option', { name: /Riverside Festival 2027/ }).click();

  await expect(page).toHaveURL(/riverside-festival-2027\/capacity$/);
  // The trail names the event; the section's title leads, with the page's own under it (896).
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(
    'Riverside Festival 2027',
  );
  await expect(page.getByRole('heading', { level: 1, name: 'Tickets' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Shared capacity' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Site capacity');
});

test('the event select can start a new event, as the organisation picker can', async ({ page }) => {
  await page.goto('/orders');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('group')
    .filter({ has: page.getByRole('button', { name: /Choose an event$/ }) })
    .click();
  await page.getByRole('option', { name: 'New event' }).click();
  await expect(page).toHaveURL('/events/new');
});

test('inside an event, the sidebar and the tabs mark the page and the navbar shows the trail', async ({
  page,
}) => {
  await openEvent(page, 'Moonlight Jazz Night');

  const sections = page.getByRole('navigation', { name: 'Event pages' });
  const trail = page.getByRole('navigation', { name: 'Breadcrumb' });

  await openEventTab(page, 'Tickets', 'Capacity');
  const tabs = page.getByRole('navigation', { name: 'Tickets pages' });

  await expect(page).toHaveURL(/\/capacity$/);
  await expect(tabs.getByRole('link', { name: 'Capacity' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(sections.getByRole('link', { name: 'Tickets', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  // Only the overview has the event's header. A section of several pages leads with its own
  // title, its pages as tabs under it, then the page's heading (decision 896).
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tickets');
  await expect(page.getByRole('heading', { level: 2, name: 'Shared capacity' })).toBeVisible();
  await expect(trail).toContainText('Moonlight Jazz Night');
  await expect(trail).toContainText('Capacity');

  await trail.getByRole('link', { name: 'Events' }).click();
  await expect(page).toHaveURL('/events');
});

test('the event’s menu in the sidebar has its actions on every page of it', async ({ page }) => {
  await page.goto('/events/community-picnic/options');

  await page.getByRole('button', { name: 'Community Picnic actions' }).click();
  // A draft's Publish waits for its checklist, and says so (decision 891).
  await expect(page.getByRole('menuitem', { name: /^Publish/ })).toBeDisabled();
  await expect(page.getByRole('menuitem', { name: /^Publish/ })).toContainText(
    'Finish the setup checklist first',
  );
  await page.getByRole('menuitem', { name: 'Duplicate event' }).click();
  await expect(page.getByRole('dialog', { name: 'Duplicate event' })).toBeVisible();
  await page.keyboard.press('Escape');

  // Off an event's pages there is no event to act on.
  await page.goto('/orders');
  await expect(page.getByRole('button', { name: /^Community Picnic actions$/ })).toHaveCount(0);
});

const EVENT_ORDERS = '/events/moonlight-jazz-night/orders';
const eventCrumb = (page: Page) =>
  page
    .getByRole('navigation', { name: 'Breadcrumb' })
    .getByRole('link', { name: 'Moonlight Jazz Night', exact: true });

test('the event’s crumb shows who it is on hover and on focus (decision 892)', async ({ page }) => {
  await page.goto(EVENT_ORDERS);

  const card = page.getByRole('tooltip');

  // React Aria needs to have seen the pointer move before it treats a hover as a mouse hover.
  await page.getByRole('heading', { level: 1, name: 'Orders' }).hover();
  await eventCrumb(page).hover();
  await expect(card).toContainText('Published');
  await expect(card).toContainText(/Sold\s*\d+ of 120/);
  await expect(card).toContainText('Starts in');
  await card.getByRole('link', { name: 'Open overview' }).click();
  await expect(page).toHaveURL(/\/events\/moonlight-jazz-night$/);
  // The overview has the event's header, so its crumb is the page itself, with no card.
  await expect(eventCrumb(page)).toHaveAttribute('aria-current', 'page');

  // By keyboard: the crumb before it, then Tab, shows the same card, and Enter follows it. The
  // trail is its own streamed slot, so a Tab can land before its crumbs have hydrated.
  await page.goto(EVENT_ORDERS);
  await expect(async () => {
    await page
      .getByRole('navigation', { name: 'Breadcrumb' })
      .getByRole('link', { name: 'Events', exact: true })
      .focus();
    await page.keyboard.press('Tab');
    await expect(eventCrumb(page)).toBeFocused({ timeout: 1_000 });
  }).toPass();
  await expect(card).toContainText('Starts in');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/events\/moonlight-jazz-night$/);
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 1024, height: 768 } });

  test('a tap on the event’s crumb opens its card as a sheet, not the overview', async ({
    page,
  }) => {
    await page.goto(EVENT_ORDERS);
    await eventCrumb(page).tap();

    const sheet = page.getByRole('dialog', { name: 'Moonlight Jazz Night' });

    await expect(sheet).toContainText('Starts in');
    await expect(page).toHaveURL(/\/orders$/);
    await expect(sheet.getByRole('link', { name: 'Open overview' })).toBeVisible();
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('an event’s pages start with their own title, and the menu sheet holds its sections', async ({
    page,
  }) => {
    await openEvent(page, 'Moonlight Jazz Night');
    await page.goto(`${page.url()}/orders`);

    await expect(page.getByRole('heading', { level: 1, name: 'Orders' })).toBeVisible();

    const bar = page.getByRole('navigation', { name: 'Menu' });

    await expect(bar.getByRole('link', { name: 'Events' })).toHaveAttribute('aria-current', 'page');
    await bar.getByRole('button', { name: 'More' }).click();

    const sheet = page.getByRole('dialog', { name: 'Menu' });

    await expect(
      sheet.getByRole('navigation', { name: 'Event pages' }).getByRole('link', { name: 'Orders' }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(sheet.getByRole('button', { name: 'Moonlight Jazz Night actions' })).toBeVisible();
    await sheet
      .getByRole('navigation', { name: 'Event pages' })
      .getByRole('link', { name: 'Event day' })
      .click();
    await expect(page).toHaveURL(/\/door$/);
    await expect(sheet).toBeHidden();
  });

  test('the top bar names the event, and opens its card as a sheet', async ({ page }) => {
    await page.goto('/events/moonlight-jazz-night/tickets');

    const sheet = page.getByRole('dialog', { name: 'Moonlight Jazz Night' });

    // The top bar is the route's own client component, so a press before it hydrates is lost.
    await expect(async () => {
      await page.getByRole('banner').getByRole('button', { name: 'Moonlight Jazz Night' }).click();
      await expect(sheet).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await expect(sheet).toBeInViewport({ ratio: 1 });
    await expect(sheet).toContainText('Starts in');
    await sheet.getByRole('link', { name: 'Open overview' }).click();
    await expect(page).toHaveURL(/\/events\/moonlight-jazz-night$/);
    await expect(sheet).toBeHidden();

    // The overview has its header, so the top bar keeps the logo.
    await expect(
      page.getByRole('banner').getByRole('button', { name: 'Moonlight Jazz Night' }),
    ).toHaveCount(0);
  });
});
