import {
  expect,
  test,
  ADMIN,
  FINANCE,
  NEW_ORGANISER_STATE,
  organizationName,
  organizationPicker,
  SEEDED_ORGANIZATION,
  signIn,
  STORAGE_STATE,
  openEvent,
} from './support';

const STOREFRONT = 'http://localhost:3000';

/** What the seed gives Riverside Events, and what these tests put back. */
const SEEDED_BRAND = 'RED';

test.describe('as the owner', () => {
  test.use({ storageState: STORAGE_STATE });

  test('the team page lists everyone and their roles', async ({ page }) => {
    await page.goto('/team');

    await expect(page.getByRole('row', { name: /Admin/ })).toContainText(ADMIN.email);
    await expect(page.getByRole('row', { name: /Admin/ })).toContainText('Owner');
    await expect(page.getByRole('row', { name: /Finn Finance/ })).toContainText('Finance');
    await expect(page.getByRole('row', { name: /Dee Door/ })).toContainText('Door staff');
  });

  test('settings shows the organisation and the role', async ({ page }) => {
    await page.goto('/settings');

    const organisation = page.getByRole('tabpanel', { name: 'General' });

    await expect(organisation).toContainText(SEEDED_ORGANIZATION.name);
    await expect(organisation).toContainText('Owner');
  });

  test('a taken web address is explained on the field', async ({ page }) => {
    await page.goto('/organizations/new');
    await page.getByLabel('Organisation name').fill(SEEDED_ORGANIZATION.name);
    await page.getByRole('button', { name: 'Create organisation' }).click();

    await expect(page.getByText('That web address is taken. Try another.')).toBeVisible();
    await expect(page).toHaveURL('/organizations/new');
  });
});

test.describe('the brand colour', () => {
  test.use({ storageState: STORAGE_STATE });

  /**
   * The swatches are HeroUI radios, and the first version of this screen rendered ten plain
   * elements with no radio among them, so every check in the repository passed while clicking one
   * did nothing (doc 20). Asking for the radio by role is what makes that impossible to ship
   * again, so these assertions are deliberately about the control and not about a colour value.
   */
  test('a colour can be picked, and it accents the whole dashboard', async ({ page }) => {
    const root = page.locator('html');

    await page.goto('/settings');

    // Every colour is offered as a real radio, and the seeded one is the one chosen.
    await expect(page.getByRole('radio')).toHaveCount(10);
    await expect(page.getByRole('radio', { name: 'Red' })).toBeChecked();
    await expect(root).toHaveAttribute('data-brand', SEEDED_BRAND);

    await page.getByRole('radio', { name: 'Indigo' }).click();

    // It saves on the click, so the page it is on repaints without a reload.
    await expect(page.getByText('Brand colour set to Indigo')).toBeVisible();
    await expect(root).toHaveAttribute('data-brand', 'INDIGO');

    // And it is stored, not just held in the browser.
    await page.reload();
    await expect(root).toHaveAttribute('data-brand', 'INDIGO');
    await expect(page.getByRole('radio', { name: 'Indigo' })).toBeChecked();

    // Put the seed back, so nothing else in the run sees a colour it did not expect.
    await page.getByRole('radio', { name: 'Red' }).click();
    await expect(root).toHaveAttribute('data-brand', SEEDED_BRAND);
  });

  test("TicketPulse's own pages keep the house colour", async ({ page }) => {
    // The console is TicketPulse's, not an organiser's, even for someone who belongs to one.
    await page.goto('/platform');
    await expect(page.locator('html')).not.toHaveAttribute('data-brand');
  });
});

test('a buyer sees the organiser colour on their event page', async ({ page }) => {
  await page.goto(`${STOREFRONT}/e/riverside-festival-2027`);

  // On the page itself, not on the document, because the storefront is one site for every
  // organiser (doc 20).
  await expect(page.locator('article[data-brand]')).toHaveAttribute('data-brand', SEEDED_BRAND);
});

test.describe('as finance', () => {
  test('the team is hidden, and events are read-only', async ({ page }) => {
    await signIn(page, FINANCE);

    await page.goto('/team');
    await expect(page.getByText('Only owners and admins can see the team')).toBeVisible();

    await page.goto('/events');
    await expect(
      page.getByRole('link', { name: 'Moonlight Jazz Night', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Create event' })).toBeHidden();

    await openEvent(page, 'Moonlight Jazz Night');
    await expect(page.getByRole('region', { name: 'Capacity' })).toContainText('Main room');
    await expect(page.getByRole('link', { name: 'Edit event' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'More event actions' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Save changes' })).toBeHidden();

    await page.getByRole('link', { name: 'Tickets', exact: true }).click();
    await expect(page.getByTestId('ticket-Standard')).toContainText('£25.00');
    await expect(page.getByRole('button', { name: /^Add ticket/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Reorder Standard' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Standard actions' })).toBeHidden();

    await page.getByRole('link', { name: 'Capacity', exact: true }).click();
    await expect(page.getByRole('row', { name: /Main room/ })).toContainText('120');
    await expect(page.getByRole('button', { name: 'Add pool' })).toBeHidden();
  });
});

test.describe('as a new organiser', () => {
  // Creating organisations here keeps the admin's switcher clean.
  test.use({ storageState: NEW_ORGANISER_STATE });

  test('a second organisation can be created and switched between', async ({ page }) => {
    const second = `Second ${organizationName()}`;

    await page.goto('/');
    await organizationPicker(page).click();
    await page.getByRole('option', { name: 'New organisation' }).click();
    await expect(page).toHaveURL('/organizations/new');

    await page.getByLabel('Organisation name').fill(second);
    await page.getByRole('button', { name: 'Create organisation' }).click();
    await expect(page.getByText(`You're managing ${second}.`)).toBeVisible();

    await organizationPicker(page).click();
    await page.getByRole('option', { name: `${organizationName()} Owner`, exact: true }).click();
    await expect(page.getByText(`You're managing ${organizationName()}.`)).toBeVisible();

    await page.reload();
    await expect(page.getByText(`You're managing ${organizationName()}.`)).toBeVisible();
  });
});
