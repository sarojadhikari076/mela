import { randomUUID } from 'node:crypto';

import { householdInvitationSchema, INVITE_TOKEN_HEADER, manifestSchema } from '@mela/contracts';

import { DESKTOP, atUtsav, householdLink, PHONE, signInAsHost } from './family-support';
import { ADMIN, API, DASHBOARD, expect, followLink, test, type Page } from './support';

/**
 * Passes for the gate (doc 22, P2c; decisions 930 to 933): the households of the seeded Bhattarai
 * bratabandha answered while it was held, so the host makes their passes on the family's page;
 * one household opens its own on its link; the door lets three of its five in; and the family's
 * headcount and the venue's booking page both say who arrived, the venue's naming no household.
 * The door app's "how many?" is the door suite's `function-passes.spec.ts`. Screenshots at 375 and
 * 1440 pixels for the owner.
 */
const SHOTS = 'test-results/screenshots';
/** The Bhattarais' number in the seed (`palace-bookings.ts`), as they would type it. */
const HOST = '9801000003';
const HOUSEHOLD = 'Pandey family, Baluwatar';

test.use({ storageState: { cookies: [], origins: [] } });

/** The pass's door code, read from the household's invitation by the key its link carries. */
async function passCode(page: Page, link: string): Promise<string> {
  const { pathname, hash } = new URL(link);
  const reply = await page.request.get(
    `${API}/household-invitations/${pathname.split('/').pop() ?? ''}`,
    { headers: { [INVITE_TOKEN_HEADER]: hash.slice(1) } },
  );

  return householdInvitationSchema.parse(await reply.json()).pass?.code ?? '';
}

/** The venue's door, through the API as an admin: three of the household's five let in. */
async function letThreeIn(page: Page, code: string) {
  const organization = await atUtsav(page, ADMIN);
  const v1 = `${DASHBOARD}/v1/organizations/${organization}`;
  const { items } = (await (await page.request.get(`${v1}/checkin/events`)).json()) as {
    items: { id: string; name: string }[];
  };
  const event = items.find(({ name }) => name.startsWith('Bhattarai family'));
  const manifest = manifestSchema.parse(
    await (await page.request.get(`${v1}/events/${event?.id ?? ''}/checkin/manifest`)).json(),
  );
  const ticket = manifest.tickets.find(({ manualCode }) => manualCode === code);

  expect(ticket?.admits).toBe(5);
  // A pass names no household at the door (decision 932).
  expect(JSON.stringify(manifest)).not.toContain('Pandey');

  const scanned = await page.request.post(`${v1}/events/${event?.id ?? ''}/checkin/scans`, {
    data: { ticketId: ticket?.id, clientId: randomUUID(), people: 3 },
    headers: { Origin: DASHBOARD },
  });

  expect(scanned.ok()).toBe(true);
}

test('a family makes its households’ passes, one opens its own, and arrivals are counted', async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);

  // The host, on their phone: the bratabandha's guests, answered before it was confirmed.
  await page.setViewportSize(PHONE);
  await signInAsHost(page, HOST);
  await page
    .getByRole('link', { name: /Bhattarai family/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Bhattarai family' })).toBeVisible();

  const guests = page.getByRole('region', { name: 'पाहुना' });

  await expect(guests.getByText('3 घर पास बिना आउँदै छन्।')).toBeVisible();
  await page.screenshot({ fullPage: true, path: `${SHOTS}/p2c-family-make-passes-phone.png` });
  await guests.getByRole('button', { name: 'उनीहरूको पास बनाउनुहोस्' }).click();
  await expect(guests.getByText('उनीहरूको पास उनीहरूकै लिंकमा छ।').first()).toBeVisible();
  await expect(guests.getByText('पास तयार', { exact: true })).toHaveCount(3);
  await expect(guests.getByRole('button', { name: 'उनीहरूको पास बनाउनुहोस्' })).toHaveCount(0);

  const link = await householdLink(page, HOUSEHOLD);

  // The household, on its own phone: its pass, for everyone it invites.
  const guest = await (await browser.newContext({ viewport: PHONE })).newPage();

  await guest.goto(link);
  await expect(guest.getByRole('heading', { name: 'गेटका लागि तपाईंको पास' })).toBeVisible();
  await expect(guest.getByRole('img', { name: `${HOUSEHOLD} को पास` })).toBeVisible();
  await expect(guest.getByText('5 जनासम्म भित्र जान दिन्छ')).toBeVisible();
  await guest.screenshot({ fullPage: true, path: `${SHOTS}/p2c-household-pass-phone.png` });
  await guest.setViewportSize(DESKTOP);
  await guest.screenshot({ fullPage: true, path: `${SHOTS}/p2c-household-pass-desktop.png` });

  // The door lets three of the five in.
  const admin = await (await browser.newContext({ viewport: DESKTOP })).newPage();

  await letThreeIn(admin, await passCode(admin, link));

  // The family sees them arrive.
  await page.reload();
  await expect(guests.getByText('11 मध्ये 3 जना आइपुगे')).toBeVisible();
  await page.screenshot({ fullPage: true, path: `${SHOTS}/p2c-family-arrived-phone.png` });
  await page.setViewportSize(DESKTOP);
  await page.screenshot({ fullPage: true, path: `${SHOTS}/p2c-family-arrived-desktop.png` });

  // And so does the venue, with no household named.
  const manager = await (await browser.newContext({ viewport: DESKTOP })).newPage();

  await atUtsav(manager);
  await manager.goto('/venue/bookings?q=Bhattarai');
  await followLink(manager, manager.getByRole('link', { name: 'Bhattarai family' }).first());
  await expect(manager.getByText('3 of 11 arrived')).toBeVisible();
  await expect(manager.getByText(HOUSEHOLD)).toHaveCount(0);
  await manager.screenshot({ fullPage: true, path: `${SHOTS}/p2c-venue-arrived-desktop.png` });
  await manager.setViewportSize(PHONE);
  await manager.screenshot({ fullPage: true, path: `${SHOTS}/p2c-venue-arrived-phone.png` });
});
