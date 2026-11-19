import { BRAND_COLORS, BRAND_COLOR_IDS, brandColorId } from '@mela/contracts';

import { createOrganisation } from './sign-up';
import {
  ADMIN,
  expect,
  fillEvent,
  FINANCE,
  NEW_ORGANISER_STATE,
  openEvent,
  organizationName,
  organizationPicker,
  SEEDED_ORGANIZATION,
  signIn,
  STORAGE_STATE,
  STOREFRONT,
  test,
} from './support';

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

    const organisation = page.getByRole('main');

    // The name is an editable field, so it is the field's value and not the panel's text.
    await expect(organisation.getByLabel('Organisation name')).toHaveValue(
      SEEDED_ORGANIZATION.name,
    );
    await expect(organisation).toContainText(SEEDED_ORGANIZATION.slug);

    // The role is the person's own, so it is shown in Account › Organisations (decision 848).
    await page.goto('/account/organisations');
    await expect(page.getByRole('listitem', { name: SEEDED_ORGANIZATION.name })).toContainText(
      'Owner',
    );
  });

  test('a taken page address opens its field, with the reason', async ({ page }) => {
    await page.goto('/organizations/new');
    await createOrganisation(page, { name: SEEDED_ORGANIZATION.name });

    await expect(page.getByText('That page address is taken. Try another.')).toBeVisible();
    await expect(page.getByLabel('Page address')).toHaveValue(SEEDED_ORGANIZATION.slug);
    await expect(page).toHaveURL('/organizations/new');
  });
});

// Decision 734: a team link from another site asks first, so nobody else can flip the team.
test('a team link from another site asks before switching, then opens the page', async ({
  page,
}) => {
  await signIn(page, ADMIN);

  const me = (await (await page.request.get('/v1/me')).json()) as {
    memberships: { id: string; name: string }[];
  };
  const dhun = me.memberships.find(({ name }) => name === 'Dhun Live');

  expect(dhun, 'the seed puts admin@ on Dhun Live').toBeDefined();
  await page.goto(`/switch/confirm?org=${dhun?.id ?? ''}&to=/orders`);
  await expect(page.getByRole('heading', { name: 'Open Dhun Live?' })).toBeVisible();
  await page.getByRole('button', { name: 'Open Dhun Live' }).click();

  await expect(page).toHaveURL('/orders');
  await expect(organizationPicker(page)).toContainText('Dhun Live');
});

test.describe('the brand colour', () => {
  test.use({ storageState: STORAGE_STATE });

  /**
   * The swatches are HeroUI radios. Ten plain elements with no radio among them pass every other
   * check in the repository while clicking one does nothing (doc 20), so asking for the radio by
   * role is the guard, and these assertions are about the control and not about a colour value.
   */
  test('a colour can be picked, and it accents the whole dashboard', async ({ page }) => {
    const root = page.locator('html');
    /**
     * The swatch, not the radio. `Radio.Content` draws a pressable label over the input: that is
     * what an organiser clicks and what React Aria listens to, so the input sits behind it and
     * Playwright rightly refuses to click it. The `radio` role is still asserted below, which is
     * what proves the swatches are radios at all.
     */
    const swatch = (name: string) =>
      page.locator('label[data-slot="radio-content"]', { hasText: new RegExp(`^${name}$`) });

    const save = page.getByRole('region', { name: 'Unsaved changes' }).getByRole('button', {
      name: 'Save',
    });

    await page.goto('/settings/branding');

    // Every colour is offered as a real radio. In its own group: what the organisation offers is
    // a radio group on the same page.
    await expect(
      page.getByRole('radiogroup', { name: 'Brand colour' }).getByRole('radio'),
    ).toHaveCount(10);

    // Whatever it is now, not whatever the seed gave it: `pnpm test:e2e:dev` runs this against
    // the owner's own database, where they may have chosen a colour of their own.
    const before = await root.getAttribute('data-brand');

    expect(before).not.toBeNull();

    // The next colour along, so this needs no branch on what the current one happens to be.
    const current = brandColorId(before);
    const other =
      BRAND_COLOR_IDS[(BRAND_COLOR_IDS.indexOf(current) + 1) % BRAND_COLOR_IDS.length] ?? 'INDIGO';
    const otherName = BRAND_COLORS[other].label;

    await swatch(otherName).click();
    // The preview follows at once; the dashboard follows once it is saved (decision 842).
    await expect(root).toHaveAttribute('data-brand', current);
    await save.click();

    await expect(page.getByText(`Brand colour set to ${otherName}`)).toBeVisible();
    await expect(root).toHaveAttribute('data-brand', other);

    // And it is stored, not just held in the browser.
    await page.reload();
    await expect(root).toHaveAttribute('data-brand', other);
    await expect(page.getByRole('radio', { name: otherName })).toBeChecked();

    // Put it back, so nothing else in the run, and nobody's own database, sees a colour it did
    // not expect.
    await swatch(BRAND_COLORS[current].label).click();
    await save.click();
    await expect(root).toHaveAttribute('data-brand', current);
  });

  test("Mela's own pages keep the house colour", async ({ page }) => {
    // The console is Mela's, not an organiser's, even for someone who belongs to one.
    await page.goto('/platform');
    await expect(page.locator('html')).not.toHaveAttribute('data-brand');
  });
});

test('a buyer sees the organiser colour on their event page', async ({ page }) => {
  await page.goto(`${STOREFRONT}/e/riverside-festival-2027`);

  // On the page itself, not on the document, because the storefront is one site for every
  // organiser (doc 20). Which colour is the dashboard's test to make; this one is here so the
  // attribute can't quietly stop being written at all.
  await expect(page.locator('article[data-brand]')).toHaveAttribute(
    'data-brand',
    new RegExp(`^(${BRAND_COLOR_IDS.join('|')})$`),
  );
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
    await expect(
      page.getByRole('navigation', { name: 'Event pages' }).getByRole('link', { name: 'Settings' }),
    ).toHaveCount(0);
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

    await createOrganisation(page, { name: second });
    await expect(page).toHaveURL('/events/new');
    await page.goto('/');
    await expect(page.getByText(`You're managing ${second}.`)).toBeVisible();

    await organizationPicker(page).click();
    await page.getByRole('option', { name: `${organizationName()} Owner`, exact: true }).click();
    await expect(page.getByText(`You're managing ${organizationName()}.`)).toBeVisible();

    await page.reload();
    await expect(page.getByText(`You're managing ${organizationName()}.`)).toBeVisible();
  });

  test('an organisation selling in Australian dollars makes its events in them', async ({
    page,
  }) => {
    const sydney = `Sydney ${organizationName()}`;

    await page.goto('/organizations/new');
    // The country sets the currency (decision 763).
    await createOrganisation(page, { name: sydney, country: 'Australia' });
    await expect(page).toHaveURL('/events/new');
    await page.goto('/');
    await expect(page.getByText(`You're managing ${sydney}.`)).toBeVisible();

    // Settings shows it, where it can be changed for the events made after. A select's button is
    // named by its value and then its label.
    await page.goto('/settings');
    await expect(page.getByRole('button', { name: /Currency$/ })).toHaveText(
      'Australian dollars (AUD)',
    );

    // A new event sells in it: the fee example on the last step is in dollars, from AUD's own
    // schedule (1.5% + A$0.65), which no pounds price could produce.
    await page.goto('/events/new');
    await fillEvent(page, 'e2e-Dashain Sanjh');
    await page.getByRole('main').getByRole('button', { name: 'Next' }).click();
    // Who pays the fee is folded under Advanced, at its default.
    await page.getByRole('button', { name: 'Advanced' }).click();
    await expect(
      page.getByText(
        'Prices are in Australian dollars (AUD). On a A$20.00 ticket, buyers pay A$20.95',
      ),
    ).toBeVisible();
  });
});
