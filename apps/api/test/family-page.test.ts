/* eslint-disable max-lines -- one flow, the family's way in, proved end to end: access, delegates,
   codes and what the venue can't read belong together, and split they would each rebuild it. */
import {
  accountFamilySessionsSchema,
  DELEGATE_PERMISSIONS,
  FAMILY_TOKEN_HEADER,
  bookingMoneySchema,
  familyBookingListSchema,
  familyBookingSchema,
  familySessionSchema,
  problemSchema,
  type BookingView,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { ACCOUNT_CONTACT_REQUESTED_TOPIC } from '../src/modules/buyers/index.js';
import { FAMILY_CODE_REQUESTED_TOPIC } from '../src/modules/hosts/index.js';

import { createAccount, DASHBOARD_ORIGIN, type Account } from './support/accounts.js';
import { MoneyDesk, rupees } from './support/booking-money.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { accountContactHandler, familyCodeHandler } from './support/handlers.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * The family's page (doc 22, P2a; decisions 922 to 925). A family has no account: a code texted
 * to the host's or a delegate's mobile proves the number, Find my tickets' way and within its caps,
 * and a signed proof of it is re-checked on every request. So a number reaches only the bookings
 * it is on, a delegate the host removes is out at once, and the venue reads none of it.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let sms: FakeSms;
let owner: Account;
let otherOwner: Account;
let venue: Venue;
let otherVenue: Venue;
let handler: ReturnType<typeof familyCodeHandler>;

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const quotes = new QuoteDesk({ app: () => app, venue: () => venue, desk });
const money = new MoneyDesk(desk, () => venue);
const { newMobile } = quotes;
const e164 = (mobile: string) => `+977${mobile}`;
const http = () => request(app.getHttpServer());

/** A booking held for `mobile` at a venue, on a fresh evening in its first hall. */
function heldFor(mobile: string | null, at: Venue = venue, account: Account = owner) {
  return desk.logEnquiry(
    at.id,
    {
      phone: mobile ?? '',
      slot: { hallId: at.hallA, shiftId: at.evening, date: desk.freshDate() },
      then: 'HOLD',
    },
    account,
  );
}

/** Asks for a code as the page does, then runs the worker's job on what the API queued. */
async function askCode(mobile: string): Promise<void> {
  await http().post('/v1/family/codes').send({ phone: mobile, country: 'NP' }).expect(202);

  const queued = await prisma.outboxEvent.findFirstOrThrow({
    // This number's own request: files run side by side on one database.
    where: {
      topic: FAMILY_CODE_REQUESTED_TOPIC,
      payload: { path: ['phone'], equals: e164(mobile) },
    },
    orderBy: { id: 'desc' },
  });

  await handler.handle(queued.payload);
}

const textsTo = (mobile: string) => sms.sent.filter(({ to }) => to === e164(mobile));

const verify = (mobile: string, code: string) =>
  http().post('/v1/family/sessions').send({ phone: mobile, country: 'NP', code });

/** Proves `mobile` with the code texted to it, and returns the browser's proof. */
async function prove(mobile: string): Promise<string> {
  await askCode(mobile);

  const code = sms.codeFor(mobile) ?? '';
  const session = familySessionSchema.parse((await verify(mobile, code).expect(200)).body);

  return session.token;
}

const asFamily = (token: string) => ({
  get: (path: string) => http().get(`/v1/family${path}`).set(FAMILY_TOKEN_HEADER, token),
  send: (method: 'post' | 'patch' | 'delete', path: string, body?: object) =>
    http()[method](`/v1/family${path}`).set(FAMILY_TOKEN_HEADER, token).send(body),
});

const codeOf = (body: unknown) => problemSchema.parse(body).code;

async function bookingsOf(token: string) {
  const list = familyBookingListSchema.parse(
    (await asFamily(token).get('/bookings').expect(200)).body,
  );

  return list.bookings.map(({ id }) => id);
}

async function pageOf(token: string, booking: BookingView) {
  return familyBookingSchema.parse(
    (await asFamily(token).get(`/bookings/${booking.id}`).expect(200)).body,
  );
}

function addDelegate(
  token: string,
  booking: BookingView,
  mobile: string,
  permissions: string[] = [],
) {
  return asFamily(token).send('post', `/bookings/${booking.id}/delegates`, {
    name: 'Ram Mama',
    phone: mobile,
    country: 'NP',
    permissions,
  });
}

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
  handler = familyCodeHandler(app, fakeEmails().sender, sms.sender);
  owner = await createAccount(app);
  otherOwner = await createAccount(app);
  venue = await desk.createVenue(owner);
  otherVenue = await desk.createVenue(otherOwner);
});

beforeEach(() => {
  sms.reset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await app.close();
});

describe('a host proves their number', () => {
  it('and reaches the bookings it is on, at every venue, and no other family’s', async () => {
    const host = newMobile();
    const ours = await heldFor(host);
    const atAnother = await heldFor(host, otherVenue, otherOwner);
    const theirs = await heldFor(newMobile());

    const token = await prove(host);

    expect(textsTo(host).at(-1)?.text).toMatch(/^\d{6} is your Mela code/);
    expect((await bookingsOf(token)).toSorted()).toEqual([ours.id, atAnother.id].toSorted());

    const page = await pageOf(token, ours);

    expect(page).toMatchObject({
      id: ours.id,
      familyName: ours.familyName,
      status: 'HELD',
      hallName: 'Shubha',
      shiftName: 'Evening',
      access: { role: 'HOST', name: null, permissions: [...DELEGATE_PERMISSIONS] },
      delegates: [],
    });
    expect(page.money).not.toBeNull();

    // Another family's booking is the same answer as one that doesn't exist.
    const refused = await asFamily(token).get(`/bookings/${theirs.id}`).expect(404);

    expect(codeOf(refused.body)).toBe('FAMILY_BOOKING_NOT_FOUND');
    await asFamily(token).get('/bookings/not-a-booking').expect(404);
  });

  it('sees no enquiry, which is the venue’s lead and holds nothing yet', async () => {
    const host = newMobile();
    const held = await heldFor(host);

    await desk.logEnquiry(venue.id, { phone: host });

    expect(await bookingsOf(await prove(host))).toEqual([held.id]);
  });

  it('sees what is paid, each receipt with its link, and what falls due', async () => {
    const host = newMobile();
    const booking = await heldFor(host);

    await money.schedule(booking.id, { totalMinor: rupees(500_000) }).expect(200);
    await money.record(booking.id, { amountMinor: rupees(150_000), seen: true }).expect(201);

    const page = await pageOf(await prove(host), booking);

    expect(page.money).toMatchObject({
      currency: 'NPR',
      totalMinor: rupees(500_000),
      paidMinor: rupees(150_000),
      dueMinor: rupees(350_000),
    });
    expect(page.money?.receipts).toHaveLength(1);
    expect(page.money?.receipts[0]?.link).toMatch(/\/ne\/receipts\/[\w-]+#[\w-]+$/);
    // The venue's own accounts stay the venue's: no cashier, no reason a payment was voided.
    expect(JSON.stringify(page)).not.toMatch(/receivedBy|confirmedBy|voidReason/);
  });

  it('is out at once when the venue corrects the booking’s number', async () => {
    const host = newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);

    await desk
      .send('patch', desk.path(venue.id, `/bookings/${booking.id}`), {
        familyName: booking.familyName,
        phone: newMobile(),
        country: 'NP',
        occasion: booking.occasion,
        guests: booking.guests,
        notes: '',
      })
      .expect(200);

    await asFamily(token).get(`/bookings/${booking.id}`).expect(404);
    expect(await bookingsOf(token)).toEqual([]);
  });
});

describe('delegates', () => {
  it('see the function once they prove their own number, and the money only if the host said so', async () => {
    const host = newMobile();
    const uncle = newMobile();
    const booking = await heldFor(host);
    const hostToken = await prove(host);

    const added = await addDelegate(hostToken, booking, uncle).expect(201);

    expect(added.body).toMatchObject({ name: 'Ram Mama', phone: e164(uncle), permissions: [] });

    const uncleToken = await prove(uncle);
    const seen = await pageOf(uncleToken, booking);

    expect(seen.access).toEqual({ role: 'DELEGATE', name: 'Ram Mama', permissions: [] });
    expect(seen.money).toBeNull();
    expect(seen.delegates).toBeNull();

    const id = (added.body as { id: string }).id;

    await asFamily(hostToken)
      .send('patch', `/bookings/${booking.id}/delegates/${id}`, { permissions: ['MONEY'] })
      .expect(200);

    expect((await pageOf(uncleToken, booking)).money).not.toBeNull();
    expect((await pageOf(hostToken, booking)).delegates?.map(({ phone }) => phone)).toEqual([
      e164(uncle),
    ]);
  });

  it('lose access at once when the host removes them, proof or no proof', async () => {
    const host = newMobile();
    const uncle = newMobile();
    const booking = await heldFor(host);
    const hostToken = await prove(host);
    const added = await addDelegate(hostToken, booking, uncle, ['MONEY']).expect(201);
    const uncleToken = await prove(uncle);

    await pageOf(uncleToken, booking);
    await asFamily(hostToken)
      .send('delete', `/bookings/${booking.id}/delegates/${(added.body as { id: string }).id}`)
      .expect(204);

    // The proof the uncle holds is still signed and in date; it reaches nothing now.
    expect(
      codeOf((await asFamily(uncleToken).get(`/bookings/${booking.id}`).expect(404)).body),
    ).toBe('FAMILY_BOOKING_NOT_FOUND');
    expect(await bookingsOf(uncleToken)).toEqual([]);
    expect((await pageOf(hostToken, booking)).delegates).toEqual([]);

    // Removed, not deleted: the family keeps its history.
    const row = await prisma.bookingDelegate.findFirstOrThrow({
      where: { bookingId: booking.id, phone: e164(uncle) },
    });

    expect(row.removedAt).not.toBeNull();

    // And they can be trusted again, as a new row.
    await addDelegate(hostToken, booking, uncle).expect(201);
    expect(await bookingsOf(uncleToken)).toEqual([booking.id]);
  });
});

describe('who may change delegates', () => {
  it('is the host alone: a delegate can’t add, change or remove one', async () => {
    const host = newMobile();
    const uncle = newMobile();
    const booking = await heldFor(host);
    const hostToken = await prove(host);
    const added = await addDelegate(hostToken, booking, uncle, ['MONEY']).expect(201);
    const uncleToken = await prove(uncle);
    const id = (added.body as { id: string }).id;

    expect(codeOf((await addDelegate(uncleToken, booking, newMobile()).expect(403)).body)).toBe(
      'NOT_THE_HOST',
    );
    await asFamily(uncleToken)
      .send('patch', `/bookings/${booking.id}/delegates/${id}`, { permissions: [] })
      .expect(403);
    await asFamily(uncleToken)
      .send('delete', `/bookings/${booking.id}/delegates/${id}`)
      .expect(403);
  });

  it('refuses the host’s own number, a number twice, and an eleventh', async () => {
    const host = newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);
    const first = newMobile();

    expect(codeOf((await addDelegate(token, booking, host).expect(409)).body)).toBe(
      'DELEGATE_IS_HOST',
    );
    await addDelegate(token, booking, first).expect(201);
    expect(codeOf((await addDelegate(token, booking, first).expect(409)).body)).toBe(
      'DELEGATE_EXISTS',
    );

    for (let added = 1; added < 10; added += 1) {
      await addDelegate(token, booking, newMobile()).expect(201);
    }

    expect(codeOf((await addDelegate(token, booking, newMobile()).expect(422)).body)).toBe(
      'DELEGATE_LIMIT',
    );
    expect(codeOf((await addDelegate(token, booking, '01 4412345').expect(422)).body)).toBe(
      'PHONE_NOT_TEXTABLE',
    );
  });

  it('belong to their own booking: a host reaches no other booking’s', async () => {
    const ours = await heldFor(newMobile());
    const theirHost = newMobile();
    const theirs = await heldFor(theirHost);
    const ourToken = await prove(ours.phone?.slice(4) ?? '');
    const theirToken = await prove(theirHost);
    const added = await addDelegate(theirToken, theirs, newMobile()).expect(201);
    const id = (added.body as { id: string }).id;

    // Our host, naming their booking, or their delegate under our booking: nothing there.
    await addDelegate(ourToken, theirs, newMobile()).expect(404);
    await asFamily(ourToken).send('delete', `/bookings/${theirs.id}/delegates/${id}`).expect(404);
    expect(
      codeOf(
        (
          await asFamily(ourToken)
            .send('delete', `/bookings/${ours.id}/delegates/${id}`)
            .expect(404)
        ).body,
      ),
    ).toBe('DELEGATE_NOT_FOUND');
    expect((await pageOf(theirToken, theirs)).delegates).toHaveLength(1);
  });
});

describe('codes', () => {
  it('go only to a number on a booking, with the same answer either way', async () => {
    const host = newMobile();

    await heldFor(host);

    const [known, unknown] = await Promise.all([
      http().post('/v1/family/codes').send({ phone: host, country: 'NP' }),
      http().post('/v1/family/codes').send({ phone: newMobile(), country: 'NP' }),
    ]);

    expect(known.status).toBe(202);
    expect(unknown.status).toBe(202);
    expect(known.body).toEqual(unknown.body);

    const stranger = newMobile();

    await askCode(stranger);
    expect(textsTo(stranger)).toEqual([]);
  });

  it('go to nobody through a venue staff haven’t approved to text (decision 738)', async () => {
    const unapproved = await desk.createVenue(owner, { approved: false });
    const host = newMobile();

    await heldFor(host, unapproved);
    await askCode(host);

    expect(textsTo(host)).toEqual([]);
  });

  it('go to nobody for an enquiry alone', async () => {
    const host = newMobile();

    await desk.logEnquiry(venue.id, { phone: host });
    await askCode(host);

    expect(textsTo(host)).toEqual([]);
  });

  it('work once, and five wrong tries spend one', async () => {
    const host = newMobile();

    await heldFor(host);
    await askCode(host);

    const code = sms.codeFor(host) ?? '';
    const wrong = code === '000000' ? '111111' : '000000';

    await verify(host, code).expect(200);
    expect(codeOf((await verify(host, code).expect(422)).body)).toBe('LOOKUP_CODE_NOT_VALID');

    // A minute on, another code; five wrong tries, and the right one no longer works.
    const clock = app.get(Clock);
    const later = new Date(clock.now().getTime() + 61_000);

    vi.spyOn(clock, 'now').mockReturnValue(later);
    await askCode(host);

    const second = sms.codeFor(host) ?? '';

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await verify(host, wrong).expect(422);
    }

    await verify(host, second).expect(422);
  });

  it('come one a minute to a number, however often it asks', async () => {
    const host = newMobile();

    await heldFor(host);
    await askCode(host);
    await askCode(host);

    expect(textsTo(host)).toHaveLength(1);
  });

  it('stop at a number’s hourly cap, shared with Find my tickets and checkout', async () => {
    const host = newMobile();
    const clock = app.get(Clock);
    const start = clock.now().getTime();

    await heldFor(host);

    for (let minute = 0; minute < 7; minute += 1) {
      vi.spyOn(clock, 'now').mockReturnValue(new Date(start + minute * 61_000));
      await askCode(host);
    }

    expect(textsTo(host)).toHaveLength(5);
  });

  it('stop at Mela’s daily ceiling on codes', async () => {
    const host = newMobile();

    await heldFor(host);

    const env = app.get(EnvService);
    const get = env.get.bind(env);

    vi.spyOn(env, 'get').mockImplementation((key: Parameters<typeof get>[0]) =>
      key === 'SMS_DAILY_LIMIT' ? 0 : get(key),
    );
    await askCode(host);

    expect(textsTo(host)).toEqual([]);
  });

  it('refuse a number Mela can’t text', async () => {
    expect(
      codeOf(
        (
          await http()
            .post('/v1/family/codes')
            .send({ phone: '01 4412345', country: 'NP' })
            .expect(422)
        ).body,
      ),
    ).toBe('PHONE_NOT_TEXTABLE');
  });
});

describe('the proof', () => {
  it('opens nothing when missing, forged or edited', async () => {
    const host = newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);
    const [ends, , tag] = token.split('.');

    expect(codeOf((await http().get('/v1/family/bookings').expect(401)).body)).toBe(
      'FAMILY_SESSION_NOT_VALID',
    );
    await asFamily('not-a-proof').get('/bookings').expect(401);
    // Someone else's number edited into a real proof.
    await asFamily(`${ends ?? ''}.977${newMobile()}.${tag ?? ''}`)
      .get(`/bookings/${booking.id}`)
      .expect(401);
  });

  it('opens nothing once its seven days are over', async () => {
    const host = newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);
    const clock = app.get(Clock);

    vi.spyOn(clock, 'now').mockReturnValue(new Date(clock.now().getTime() + 7 * 86_400_000));

    await asFamily(token).get(`/bookings/${booking.id}`).expect(401);
  });
});

describe('what the venue reads (rule 4)', () => {
  it('names no delegate, nor their number, anywhere on the booking', async () => {
    const host = newMobile();
    const uncle = newMobile();
    const booking = await heldFor(host);

    await addDelegate(await prove(host), booking, uncle, ['MONEY']).expect(201);

    const venueSees = JSON.stringify([
      await desk.bookingOf(booking.id),
      bookingMoneySchema.parse(
        (await desk.read(desk.path(venue.id, `/bookings/${booking.id}/money`)).expect(200)).body,
      ),
      (await desk.read(desk.path(venue.id, '/bookings')).expect(200)).body,
      (await desk.read(`/v1/organizations/${venue.id}/audit-log`).expect(200)).body,
    ]);

    expect(venueSees).not.toContain('Ram Mama');
    expect(venueSees).not.toContain(uncle);
  });
});

describe('a buyer account with the host’s mobile proved (decision 1033)', () => {
  it('opens the family’s pages with no code of its own', async () => {
    const mobile = newMobile();
    const booking = await heldFor(mobile);
    const account = await createAccount(app);
    const accountHandler = accountContactHandler(app, fakeEmails().sender, sms.sender);
    const asAccount = (method: 'get' | 'post', path: string) =>
      http()
        [method](`/v1/account${path}`)
        .set('Cookie', account.cookie)
        .set('Origin', DASHBOARD_ORIGIN);

    await asAccount('post', '/contacts').send({ phone: mobile, country: 'NP' }).expect(202);

    const queued = await prisma.outboxEvent.findFirstOrThrow({
      where: {
        topic: ACCOUNT_CONTACT_REQUESTED_TOPIC,
        payload: { path: ['phone'], equals: e164(mobile) },
      },
      orderBy: { id: 'desc' },
    });

    await accountHandler.handle(queued.payload);
    await asAccount('post', '/contacts/verify')
      .send({ phone: mobile, country: 'NP', code: sms.codeFor(mobile) ?? '' })
      .expect(200);

    const { items } = accountFamilySessionsSchema.parse(
      (await asAccount('get', '/family-sessions').expect(200)).body,
    );

    expect(items.map(({ phone }) => phone)).toEqual([e164(mobile)]);
    expect(await bookingsOf(items[0]?.token ?? '')).toContain(booking.id);
  });
});
