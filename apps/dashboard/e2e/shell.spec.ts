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

test('an event stays in the sidebar on pages outside it', async ({ page }) => {
  await openEvent(page, 'Moonlight Jazz Night');

  const nav = page.getByRole('navigation', { name: 'Main' });
  const picker = nav.locator('[data-slot="autocomplete-trigger"]');

  await nav.getByRole('link', { name: 'Finance', exact: true }).click();
  await expect(page).toHaveURL('/finance');
  await expect(picker).toContainText('Moonlight Jazz Night');
  await expect(nav.getByRole('link', { name: 'Capacity' })).toBeVisible();

  await page.reload();
  await expect(picker).toContainText('Moonlight Jazz Night');
});

test('the picker switches event, and stays on the same kind of page', async ({ page }) => {
  await openEvent(page, 'Moonlight Jazz Night');

  const nav = page.getByRole('navigation', { name: 'Main' });

  await nav.getByRole('link', { name: 'Capacity' }).click();
  await expect(page).toHaveURL(/\/capacity$/);
  await nav.getByRole('group').filter({ hasText: 'Moonlight Jazz Night' }).click();
  await page.getByRole('searchbox', { name: 'Search events' }).fill('river');
  await page.getByRole('option', { name: /Riverside Festival 2027/ }).click();

  await expect(page).toHaveURL(/\/capacity$/);
  // The event's header is the overview's, so the trail names the event and the page has its own.
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(
    'Riverside Festival 2027',
  );
  await expect(page.getByRole('heading', { level: 1, name: 'Shared capacity' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Site capacity');
});

test('inside an event, the sidebar shows it and the navbar shows the trail', async ({ page }) => {
  await openEvent(page, 'Moonlight Jazz Night');

  const nav = page.getByRole('navigation', { name: 'Main' });
  const trail = page.getByRole('navigation', { name: 'Breadcrumb' });

  await nav.getByRole('link', { name: 'Capacity' }).click();

  await expect(page).toHaveURL(/\/capacity$/);
  await expect(nav.getByRole('link', { name: 'Capacity' })).toHaveAttribute('aria-current', 'page');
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

test('the event picker can start a new event, as the organisation picker can', async ({ page }) => {
  await page.goto('/orders');

  const nav = page.getByRole('navigation', { name: 'Main' });

  await nav
    .getByRole('group')
    .filter({ has: page.getByRole('button', { name: /Choose an event$/ }) })
    .click();
  await page.getByRole('option', { name: 'New event' }).click();
  await expect(page).toHaveURL('/events/new');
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

  await expect(page.getByText('Owner', { exact: true })).toBeVisible();
  await expect(page.getByText('admin@mela.com')).toBeVisible();
  await page.getByRole('menuitem', { name: 'Team' }).click();
  await expect(page).toHaveURL('/team');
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

  test('an event’s page opens on its own title, and its header and actions stay on the overview', async ({
    page,
  }) => {
    await openEvent(page, 'Moonlight Jazz Night');

    const overview = page.url();

    await expect(page.getByRole('button', { name: 'More event actions' })).toBeVisible();

    await page.goto(`${overview}/orders`);
    await expect(page.getByRole('heading', { level: 1, name: 'Orders' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'More event actions' })).toBeHidden();
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Moonlight Jazz Night', exact: true }),
    ).toHaveCount(0);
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
