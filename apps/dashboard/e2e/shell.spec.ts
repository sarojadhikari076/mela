import { expect, openEvent, organizationPicker, PASSWORD, test, STORAGE_STATE } from './support';

test.use({ storageState: STORAGE_STATE });

test('the sidebar moves between sections and marks the current one', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });

  await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');

  for (const [link, section] of [
    ['Events', 'Events'],
    ['Audience', 'Audience'],
    ['Finance', 'Finance'],
    ['Team', 'Team'],
    ['Settings', 'Settings'],
  ] as const) {
    // The event section has its own Settings, and the organisation's comes last.
    const target = nav.getByRole('link', { name: link, exact: true }).last();

    await target.click();

    await expect(page).toHaveURL(`/${section.toLowerCase()}`);
    await expect(page.getByRole('heading', { level: 1, name: section })).toBeVisible();
    await expect(target).toHaveAttribute('aria-current', 'page');
  }
});

test('the sidebar holds the workspace, and Finance stays marked on its tabs', async ({ page }) => {
  await openEvent(page, 'Moonlight Jazz Night');

  const nav = page.getByRole('navigation', { name: 'Main' });

  // An event's pages are its header's tabs, not sidebar links (decision 743).
  await expect(nav.getByRole('link', { name: 'Capacity' })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Orders' })).toHaveCount(1);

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

test('the header switches event, and stays on the same kind of page', async ({ page }) => {
  await openEvent(page, 'Moonlight Jazz Night');

  const tabs = page.getByRole('navigation', { name: 'Event pages' });

  await tabs.getByRole('link', { name: 'Tickets', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Tickets pages' })
    .getByRole('link', { name: 'Capacity' })
    .click();
  await expect(page).toHaveURL(/\/capacity$/);
  await page.getByRole('group', { name: 'Switch event' }).click();
  await page.getByRole('searchbox', { name: 'Search events' }).fill('river');
  await page.getByRole('option', { name: /Riverside Festival 2027/ }).click();

  await expect(page).toHaveURL(/riverside-festival-2027\/capacity$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Riverside Festival 2027' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Shared capacity' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Site capacity');
});

test('inside an event, the tabs mark the page and the navbar shows the trail', async ({ page }) => {
  await openEvent(page, 'Moonlight Jazz Night');

  const tabs = page.getByRole('navigation', { name: 'Event pages' });
  const trail = page.getByRole('navigation', { name: 'Breadcrumb' });

  await tabs.getByRole('link', { name: 'Tickets', exact: true }).click();
  const section = page.getByRole('navigation', { name: 'Tickets pages' });

  await section.getByRole('link', { name: 'Capacity' }).click();
  await expect(page).toHaveURL(/\/capacity$/);
  await expect(section.getByRole('link', { name: 'Capacity' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(tabs.getByRole('link', { name: 'Tickets', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(trail).toContainText('Moonlight Jazz Night');
  await expect(trail).toContainText('Capacity');

  await trail.getByRole('link', { name: 'Events' }).click();
  await expect(page).toHaveURL('/events');
});

test('the sidebar collapses to a rail, and remembers across a reload', async ({ page }) => {
  await page.goto('/');

  const sidebar = page.locator('aside');
  const width = async () => (await sidebar.boundingBox())?.width ?? 0;

  await expect.poll(width).toBe(240);

  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect.poll(width).toBe(56);

  await page.reload();
  await expect.poll(width).toBe(56);

  const finance = page.getByRole('link', { name: 'Finance' });

  // React Aria needs to have seen the pointer move before it treats a hover as a mouse hover.
  await page.getByRole('link', { name: 'Audience' }).hover();
  await finance.hover();
  await expect(page.getByRole('tooltip')).toHaveText('Finance');
  await finance.click();
  await expect(page).toHaveURL('/finance');

  await expect(async () => {
    await page.keyboard.press('ControlOrMeta+b');
    await expect.poll(width, { timeout: 1_000 }).toBe(240);
  }).toPass();
});

test('notifications list what needs attention and link to it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Notifications/ }).click();

  const panel = page.getByRole('dialog', { name: 'Notifications' });

  await expect(panel).toContainText('Early Bird Weekend');
  await panel.getByRole('link', { name: /Early Bird Weekend/ }).click();

  await expect(page).toHaveURL(/\/tickets$/);
  await expect(panel).toBeHidden();
});

test('the account menu shows who you are and how to leave', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Account menu' }).click();

  // The sidebar's foot names the role too, so this is the menu's own line.
  await expect(page.getByText('Owner', { exact: true }).last()).toBeVisible();
  await expect(page.getByText('admin@mela.com')).toBeVisible();
  await page.getByRole('menuitem', { name: 'Organisation settings' }).click();
  await expect(page).toHaveURL('/settings');
});

test('the account menu sets the theme, which survives a reload', async ({ page }) => {
  const html = page.locator('html');

  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');

  // The menu only opens once the page has hydrated, so keep trying until it does.
  await expect(async () => {
    await page.getByRole('button', { name: 'Account menu' }).click();
    await expect(page.getByRole('radio', { name: 'System' })).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await expect(page.getByRole('radio', { name: 'System' })).toBeChecked();
  await expect(html).not.toHaveClass(/\bdark\b/);

  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(html).toHaveClass(/\bdark\b/);

  await page.reload();
  await expect(html).toHaveClass(/\bdark\b/);

  await expect(async () => {
    await page.getByRole('button', { name: 'Account menu' }).click();
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked({ timeout: 1_000 });
  }).toPass();
  await page.getByRole('radio', { name: 'System' }).click();
  await expect(html).not.toHaveClass(/\bdark\b/);
});

const SEARCH = 'Search events, pages and actions';

test('the command palette opens from the keyboard and jumps to a page', async ({ page }) => {
  await page.goto('/');

  const search = page.getByRole('searchbox', { name: SEARCH });

  // The shortcut only works once the page has hydrated, so keep trying until it opens.
  await expect(async () => {
    await page.keyboard.press('ControlOrMeta+k');
    await expect(search).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(search).toBeFocused();
  await search.fill('finan');
  await expect(page.getByRole('option')).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL('/finance');
  await expect(search).toBeHidden();
});

test('the command palette finds events by name or place', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Search' }).click();

  const search = page.getByRole('searchbox', { name: SEARCH });

  await expect(page.getByRole('option', { name: /Riverside Festival/ })).toBeVisible();
  await search.fill('bath');
  await page.getByRole('option', { name: /Moonlight Jazz Night/ }).click();

  await expect(page).toHaveURL(/\/events\/[\da-z-]+$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Moonlight Jazz Night' })).toBeVisible();
});

test('inside an event, the palette offers its pages first', async ({ page }) => {
  await openEvent(page, 'Moonlight Jazz Night');

  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('option', { name: 'Capacity' }).click();

  await expect(page).toHaveURL(/\/capacity$/);
});

test('the command palette can run actions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('option', { name: /Collapse sidebar/ }).click();

  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
});

test('the command palette says when nothing matches', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('searchbox', { name: SEARCH }).fill('zzz');

  await expect(page.getByText('No results for “zzz”.')).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('the menu opens a drawer that closes after navigating', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden();

    await page.getByRole('button', { name: 'Open menu' }).click();
    const drawer = page.getByRole('dialog', { name: 'Menu' });

    await drawer.getByRole('link', { name: 'Events', exact: true }).click();

    await expect(page).toHaveURL('/events');
    await expect(drawer).toBeHidden();
  });

  test('the organisation switcher works from inside the drawer', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await organizationPicker(page.getByRole('dialog', { name: 'Menu' })).click();

    await expect(page.getByRole('option', { name: 'New organisation' })).toBeVisible();
  });

  test('every page of an event keeps its header, and the bottom bar opens the rest', async ({
    page,
  }) => {
    await openEvent(page, 'Moonlight Jazz Night');
    await page.goto(`${page.url()}/orders`);

    await expect(
      page.getByRole('heading', { level: 1, name: 'Moonlight Jazz Night' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Orders' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'More event actions' })).toBeVisible();

    const bar = page.getByRole('navigation', { name: 'Menu' });

    await expect(bar.getByRole('link', { name: 'Events' })).toHaveAttribute('aria-current', 'page');
    await bar.getByRole('button', { name: 'More' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Audience' }),
    ).toBeVisible();
  });

  test('the page does not scroll sideways', async ({ page }) => {
    await page.goto('/');

    const overflows = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );

    expect(overflows).toBe(false);
  });
});

// Decision 442. A brand-new account, because the admin's is shared by every test running beside
// this one, and switching it would turn their pages Nepali too.
test.describe('in Nepali', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('the account menu switches the dashboard to Nepali, and the account keeps it', async ({
    page,
  }) => {
    await page.goto('/sign-up');
    await page.getByLabel('Your name').fill('Bhasa Tester');
    await page
      .getByLabel('Email', { exact: true })
      .fill(`language-${String(Date.now())}@example.com`);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL('/organizations/new');

    await expect(async () => {
      await page.getByRole('button', { name: 'Account menu' }).click();
      await expect(page.getByRole('radio', { name: 'English' })).toBeChecked({ timeout: 1_000 });
    }).toPass();
    await page.getByRole('radio', { name: 'नेपाली' }).click();

    await expect(page.locator('html')).toHaveAttribute('lang', 'ne-NP');
    await expect(page.getByRole('button', { name: 'खाता मेनु' })).toBeVisible();

    // On the account, not only in this browser.
    await page.context().clearCookies({ name: 'mela_language' });
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ne-NP');
  });

  test('signed out, the sign-in page speaks the language this browser chose, errors too', async ({
    page,
    baseURL,
  }) => {
    await page.context().addCookies([{ name: 'mela_language', value: 'ne', url: baseURL ?? '' }]);
    await page.goto('/sign-in');

    await expect(page.getByRole('heading', { level: 1, name: 'फेरि स्वागत छ' })).toBeVisible();
    // The shared schema writes English; the form says it in Nepali.
    await expect(async () => {
      await page.getByRole('button', { name: 'साइन इन गर्नुहोस्' }).click();
      await expect(page.getByText('मान्य इमेल ठेगाना हाल्नुहोस्')).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await expect(page.getByText('आफ्नो पासवर्ड हाल्नुहोस्')).toBeVisible();
  });
});
