import {
  familyGuestsSchema,
  familySessionSchema,
  householdInvitationSchema,
  FAMILY_TOKEN_HEADER,
  INVITE_TOKEN_HEADER,
} from '@mela/contracts';

import { API, DOOR_APP, expect, test, type Page } from './support';

/**
 * A household's pass at the door (doc 22, P2c; decision 930): the door scans the QR the household
 * opens on its own link, asks "how many?", and lets them in on one scan; a second scan of it is
 * already in and offers to add late arrivals, up to what it admits. The seeded Bhattarai
 * bratabandha at Utsav Party Palace, whose households answered before it was confirmed; the
 * worker issues their passes as it follows the confirmation, and opening a household's link makes
 * one still due (decision 935), so the pass is read here through the API as its link would.
 * Screenshots at 375 and 1440 pixels for the owner.
 */
const SHOTS = 'test-results/screenshots';
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1440, height: 900 };
/** The Bhattarais' number in the seed (`palace-bookings.ts`). */
const HOST = { phone: '9801000003', country: 'NP' };
const HOUSEHOLD = 'Khadka family, Budhanilkantha';
/** An owner or admin: door staff only see the events they're assigned to (doc 20). */
const ADMIN = { email: 'admin@mela.com', password: 'Admin@123' };
/** The API refuses a change from a page it doesn't know. */
const ORIGIN = { Origin: DOOR_APP };
const MAILPIT_API = `${process.env.MAILPIT_URL ?? 'http://localhost:8025'}/api/v1`;

type Mailbox = { messages: { ID: string }[] };

/** The family's code, from the SMS Mailpit holds for the host's number. */
async function codeFor(page: Page): Promise<string> {
  const query = `${MAILPIT_API}/search?query=${encodeURIComponent(`to:"977${HOST.phone}@sms.localhost"`)}`;
  let code = '';

  await expect(async () => {
    const { messages } = (await (await page.request.get(query)).json()) as Mailbox;
    const texts = await Promise.all(
      messages.map(async ({ ID }) => {
        const message = await page.request.get(`${MAILPIT_API}/message/${ID}`);

        return ((await message.json()) as { Text: string }).Text.trim();
      }),
    );

    code = texts.map((text) => /^(\d{6}) /.exec(text)?.[1]).find(Boolean) ?? '';
    expect(code).not.toBe('');
  }).toPass({ timeout: 20_000 });

  return code;
}

/** What the family's page and a household's link do: prove the number, and open its pass. */
async function householdPass(page: Page) {
  const query = `${MAILPIT_API}/search?query=${encodeURIComponent(`to:"977${HOST.phone}@sms.localhost"`)}`;

  await page.request.delete(query);
  expect(
    (await page.request.post(`${API}/family/codes`, { data: HOST, headers: ORIGIN })).ok(),
  ).toBe(true);

  const session = familySessionSchema.parse(
    await (
      await page.request.post(`${API}/family/sessions`, {
        data: { ...HOST, code: await codeFor(page) },
        headers: ORIGIN,
      })
    ).json(),
  );
  const family = { ...ORIGIN, [FAMILY_TOKEN_HEADER]: session.token };
  const { bookings } = (await (
    await page.request.get(`${API}/family/bookings`, { headers: family })
  ).json()) as { bookings: { id: string; familyName: string }[] };
  const booking = bookings.find(({ familyName }) => familyName === 'Bhattarai family');
  const guests = familyGuestsSchema.parse(
    await (
      await page.request.get(`${API}/family/bookings/${booking?.id ?? ''}/guests`, {
        headers: family,
      })
    ).json(),
  );
  const link = new URL(guests.households.find(({ name }) => name === HOUSEHOLD)?.link ?? '');
  const invitation = householdInvitationSchema.parse(
    await (
      await page.request.get(
        `${API}/household-invitations/${link.pathname.split('/').pop() ?? ''}`,
        {
          headers: { [INVITE_TOKEN_HEADER]: link.hash.slice(1) },
        },
      )
    ).json(),
  );

  expect(invitation.pass).not.toBeNull();

  return invitation.pass ?? { qrSvg: '', code: '', admits: 0 };
}

/** Puts the pass's own SVG in front of the camera, big enough to read, or clears it. */
async function showPass(page: Page, svg: string | null) {
  const source = svg
    ? `data:image/svg+xml;base64,${Buffer.from(svg.replace('<svg ', '<svg width="480" height="480" ')).toString('base64')}`
    : null;

  await page.evaluate(async (image) => {
    await (window as unknown as { showQr: (value: string | null) => Promise<void> }).showQr(image);
  }, source);
}

test('a household’s pass lets in as many as the door counts, and its late arrivals', async ({
  page,
}) => {
  test.setTimeout(120_000);

  const pass = await householdPass(page);

  expect(pass.admits).toBe(4);

  await page.setViewportSize(PHONE);
  await page.goto(DOOR_APP);
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Password').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('button', { name: /Bhattarai family · Utsav Party Palace/ }).click();
  await expect(page.getByRole('status').filter({ hasText: /Live/ })).toBeVisible({
    timeout: 20_000,
  });

  // The phone knows it's a pass from its list, so it asks before it sends anything.
  await showPass(page, pass.qrSvg);

  const sheet = page.getByRole('alertdialog', { name: 'How many are coming in?' });

  await expect(sheet).toBeVisible({ timeout: 15_000 });
  await expect(sheet.getByRole('button', { name: 'Let 4 in' })).toBeInViewport();
  await page.screenshot({ path: `${SHOTS}/p2c-door-how-many-phone.png` });
  await sheet.getByRole('button', { name: /Decrease/ }).click();
  await sheet.getByRole('button', { name: 'Let 3 in' }).click();

  const answer = page.getByRole('alert').filter({ hasText: /Let them in|Already used/ });

  await expect(answer).toContainText('Let them in');
  await expect(answer).toContainText('3 of 4 in');
  await page.screenshot({ path: `${SHOTS}/p2c-door-let-in-phone.png` });

  // Still in front of the camera, it's read again once the answer has gone: already in, with
  // room for one more, which the door adds.
  await expect(answer).toContainText('Already used', { timeout: 15_000 });
  await expect(answer).toContainText('3 of 4 in');
  await showPass(page, null);
  await page.screenshot({ path: `${SHOTS}/p2c-door-already-in-phone.png` });
  await page.setViewportSize(DESKTOP);
  await page.getByRole('button', { name: 'Let more in' }).click();

  const more = page.getByRole('alertdialog', { name: 'How many more are coming in?' });

  await expect(more.getByRole('button', { name: 'Let 1 in' })).toBeInViewport();
  await page.screenshot({ path: `${SHOTS}/p2c-door-how-many-more-desktop.png` });
  await more.getByRole('button', { name: 'Let 1 in' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Let them in' })).toContainText(
    '4 of 4 in',
  );
});
