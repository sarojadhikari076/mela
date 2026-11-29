import { openFunctionTab, signInToMe, storefrontUrl } from './me-support';
import { expect, test, type Page } from './support';

/**
 * Invitations that travel (ADR 0015, decisions 1131 and 1132): from a function's Guests tab in the
 * storefront's `/me`, a family sends every household its own link, and shares one public link for
 * any chat; the household with a Mela account hears in its Invitations. The Pokharels' seeded
 * bratabandha, whose host signs in by a code to the number the seed gives.
 */
const HOST = '9841000004';
const FUNCTION = 'आरवको व्रतबन्ध';

test.use({ storageState: { cookies: [], origins: [] } });

/** Signs the Pokharels' host in, in Nepali where a number's country is Nepal, then in English. */
async function openGuests(page: Page): Promise<void> {
  await signInToMe(page, { mobile: HOST }, { next: '/me/functions', language: 'ne' });
  await page.goto(storefrontUrl('/me/functions'));
  await page.getByRole('link', { name: FUNCTION }).click();
  await openFunctionTab(page, 'Guests');
  await expect(page.getByRole('heading', { level: 2, name: 'Guests' })).toBeVisible();
}

/** The phone's own share sheet is the browser's to give, so the apps' links are what show. */
async function withoutShareSheet(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined });
  });
}

test('a family sends every household its link, and shares one public link, which shows no guest', async ({
  page,
  browser,
}) => {
  test.setTimeout(240_000);

  await withoutShareSheet(page);
  await openGuests(page);

  // A household with no address is one Mela can't reach yet (a mobile alone is too, at a home function), so its link is shared by hand, and counted so.
  const household = `Tamang family ${String(Date.now()).slice(-5)}`;
  const guests = page.getByRole('main');

  await guests.getByRole('button', { name: 'Add a household' }).click();
  await guests.getByLabel('Household', { exact: true }).fill(household);
  await guests.getByRole('button', { name: 'Invite them' }).click();
  await expect(guests.getByText(household, { exact: true })).toBeVisible();

  const sending = page.getByRole('main');
  const send = sending.getByRole('button', { name: 'Send invitations' });

  // The seed leaves a household with an address unsent, unless the other test sent it first:
  // sending what Mela can reach leaves only those it can't, which the panel then names, with
  // nothing left to send (decision 1133).
  // eslint-disable-next-line playwright/no-conditional-in-test -- which spec sends first varies
  if (await send.isEnabled()) {
    await send.click();
  }

  await expect(
    sending.getByText(/Mela can’t reach \d+ yet: share their links? yourself/).first(),
  ).toBeVisible();
  await expect(send).toBeDisabled();

  // One link for any chat, made when it is first asked for.
  const sharing = page.getByRole('main');

  await sharing.getByRole('button', { name: 'Share the invitation' }).click();
  await expect(sharing.getByRole('link', { name: 'WhatsApp' })).toBeVisible();

  const shared = (
    await sharing
      .getByText(/\/invite\/[\w-]+/)
      .first()
      .innerText()
  ).trim();

  // The storefront's Nepali page, as a household's own link is (decision 1132).
  expect(shared).toMatch(/\/ne\/invite\/[\w-]+$/);

  // Opened by anyone, signed out, here in English: the function, its day and place, and never
  // its guests.
  const stranger = await (await browser.newContext()).newPage();
  const english = shared.replace('/ne/invite/', '/invite/');

  await stranger.goto(english.replace(/^https?:\/\/[^/]+/, storefrontUrl('').replace(/\/$/, '')));
  await expect(stranger.getByRole('heading', { level: 1, name: FUNCTION })).toBeVisible();
  await expect(stranger.getByText('Day', { exact: true })).toBeVisible();
  await expect(stranger.getByText('Place', { exact: true })).toBeVisible();
  await expect(stranger.getByRole('link', { name: 'Plan yours' })).toBeVisible();
  await expect(stranger.getByText(household)).toHaveCount(0);
  await expect(stranger.getByText('Adhikari')).toHaveCount(0);
  await expect(stranger).toHaveURL(/\/invite\//);
});

test('an invitation sent to a Mela account’s own address is in its Invitations', async ({
  page,
  browser,
}) => {
  test.setTimeout(240_000);

  // Someone with a Mela account, which has proved this address by signing in with it.
  const email = `invitee-${String(Date.now())}@example.com`;
  const invitee = await (await browser.newContext()).newPage();

  await signInToMe(invitee, { email }, { next: '/me/invitations' });
  await expect(invitee.getByRole('heading', { level: 1, name: 'Invitations' })).toBeVisible();
  await expect(invitee.getByText('No invitations yet')).toBeVisible();

  await openGuests(page);

  const household = `Invitee family ${String(Date.now()).slice(-5)}`;
  const guests = page.getByRole('main');

  await guests.getByRole('button', { name: 'Add a household' }).click();
  await guests.getByLabel('Household', { exact: true }).fill(household);
  await guests.getByLabel('Email, if you have it').fill(email);
  await guests.getByRole('button', { name: 'Invite them' }).click();
  await expect(guests.getByText(household, { exact: true })).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Send invitations' }).click();
  // With it, any other household the seed left unsent that Mela can reach.
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: /\d+ invitations? on (its|their) way/ })
      .first(),
  ).toBeVisible();

  // Delivery runs in the worker, so the invitee's page is read again until it arrives.
  await expect(async () => {
    await invitee.reload();
    await expect(invitee.getByRole('link', { name: new RegExp(FUNCTION) })).toBeVisible({
      timeout: 1_000,
    });
  }).toPass({ timeout: 60_000 });
  await expect(invitee.getByText('Waiting for your answer').first()).toBeVisible();
});
