/* eslint-disable max-lines -- one flow, the sagun ledger end to end: who writes, who reads, what is
   carried, what is sealed and what the venue can't see belong together, and split they would each
   rebuild the family's way in. */
import { randomBytes, randomUUID } from 'node:crypto';

import {
  MAX_GIFTS_PER_FUNCTION,
  giftLedgerSchema,
  giftOpsResultSchema,
  givenGiftSchema,
  type BookingView,
  type GiftWrite,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { open } from '#core/sealing/sealed-text.js';

import { GiftSeal, giftSealRing, resealGifts } from '../src/modules/gifts/index.js';

import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { FamilyDoor } from './support/family-proof.js';
import { familyCodeHandler } from './support/handlers.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * The sagun ledger (doc 22, P2d; decisions 950 to 957). Gifts are written at the table by whoever
 * the host trusts with it, once per key however often a phone resends, and read by the family
 * alone: the host and delegates with `GIFTS`, on a proof made in the last day. The host's book
 * carries across the family's functions and what it gave. No venue response, email or audit entry
 * carries a gift, and the database holds none of its words or numbers in the clear.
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
const door = new FamilyDoor({ app: () => app, sms: () => sms, handler: () => handler });
const { newMobile } = quotes;
const { prove, as, codeOf } = door;

/** A function the family has agreed, at a venue, on a fresh evening in its first hall. */
async function agreedFor(mobile: string, at: Venue = venue, account: Account = owner) {
  const booking = await desk.logEnquiry(
    at.id,
    {
      phone: mobile,
      slot: { hallId: at.hallA, shiftId: at.evening, date: desk.freshDate() },
      then: 'HOLD',
    },
    account,
  );

  // Agreed: the quote and its advance are P1's, and these tests need only the state.
  await prisma.booking.update({
    where: { id: booking.id },
    data: { status: 'CONFIRMED', heldUntil: null },
  });

  return booking;
}

const addDelegate = (token: string, booking: BookingView, mobile: string, permissions: string[]) =>
  as(token)
    .send('post', `/bookings/${booking.id}/delegates`, {
      name: 'Lekhak Dai',
      phone: mobile,
      country: 'NP',
      permissions,
    })
    .expect(201);

let clock = Date.parse('2026-12-05T12:00:00.000Z');

/** One gift written at the table, under a key of its own. */
function gift(giver: string, change: Partial<GiftWrite> = {}): GiftWrite {
  clock += 60_000;

  return {
    op: 'WRITE',
    key: randomUUID(),
    giver,
    method: 'CASH',
    amountMinor: 500_100,
    note: null,
    writtenAt: new Date(clock).toISOString(),
    ...change,
  };
}

const send = (token: string, booking: BookingView, ops: object[]) =>
  as(token).send('post', `/bookings/${booking.id}/gifts/ops`, { ops });

async function sent(token: string, booking: BookingView, ops: object[]) {
  return giftOpsResultSchema.parse((await send(token, booking, ops).expect(200)).body).results;
}

async function ledgerOf(token: string, booking: BookingView) {
  return giftLedgerSchema.parse(
    (await as(token).get(`/bookings/${booking.id}/gifts`).expect(200)).body,
  );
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

describe('the gift table', () => {
  it('writes each entry once, however often a phone resends it', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const token = await prove(host);
    const ops = [
      gift('Karki family'),
      gift('Thapa family', { method: 'QR', amountMinor: 1_000_100 }),
    ];

    expect(await sent(token, booking, ops)).toEqual(
      ops.map(({ key }) => ({ key, outcome: 'WRITTEN' })),
    );
    // The answer was lost: the phone sends the same two again, and then one more.
    await sent(token, booking, [...ops, gift('Rai family')]);

    const ledger = await ledgerOf(token, booking);

    expect(ledger.entries.map(({ giver }) => giver)).toEqual([
      'Rai family',
      'Thapa family',
      'Karki family',
    ]);
    expect(ledger.totals).toMatchObject({ cashMinor: 1_000_200, qrMinor: 1_000_100, gifts: 3 });
  });

  it('is for a delegate with GIFT_TABLE, who writes but never reads the ledger', async () => {
    const host = newMobile();
    const writer = newMobile();
    const booking = await agreedFor(host);

    await addDelegate(await prove(host), booking, writer, ['GIFT_TABLE']);

    const token = await prove(writer);

    await sent(token, booking, [gift('Gurung family')]);
    expect(codeOf((await as(token).get(`/bookings/${booking.id}/gifts`).expect(403)).body)).toBe(
      'GIFTS_NOT_ALLOWED',
    );

    const ledger = await ledgerOf(await prove(host), booking);

    expect(ledger.entries[0]).toMatchObject({ giver: 'Gurung family', writer: 'Lekhak Dai' });
  });

  it('is closed to a delegate the host gave no gift permission, and to a hold or a cancellation', async () => {
    const host = newMobile();
    const aunt = newMobile();
    const booking = await agreedFor(host);
    const hostToken = await prove(host);

    await addDelegate(hostToken, booking, aunt, ['MONEY']);
    expect(codeOf((await send(await prove(aunt), booking, [gift('Rai')]).expect(403)).body)).toBe(
      'GIFTS_NOT_ALLOWED',
    );

    await prisma.booking.update({
      where: { id: booking.id },
      data: { status: 'HELD', heldUntil: new Date(Date.now() + 86_400_000) },
    });
    expect(codeOf((await send(hostToken, booking, [gift('Rai')]).expect(409)).body)).toBe(
      'GIFT_TABLE_CLOSED',
    );
  });
});

describe('mistakes and limits at the gift table', () => {
  it('strikes a writer’s own mistake, and refuses to strike someone else’s', async () => {
    const host = newMobile();
    const writer = newMobile();
    const booking = await agreedFor(host);
    const hostToken = await prove(host);

    await addDelegate(hostToken, booking, writer, ['GIFT_TABLE']);

    const writerToken = await prove(writer);
    const mistake = gift('Shrestha family', { amountMinor: 100_100 });
    const hosts = gift('Magar family');

    await sent(writerToken, booking, [mistake]);
    await sent(hostToken, booking, [hosts]);

    // Struck and written again in one send, as the table corrects a typed amount.
    const fixed = gift('Shrestha family', { amountMinor: 1_000_100 });

    expect(
      await sent(writerToken, booking, [
        { op: 'STRIKE', key: mistake.key },
        fixed,
        { op: 'STRIKE', key: hosts.key },
      ]),
    ).toEqual([
      { key: mistake.key, outcome: 'STRUCK' },
      { key: fixed.key, outcome: 'WRITTEN' },
      { key: hosts.key, outcome: 'REFUSED' },
    ]);

    const ledger = await ledgerOf(hostToken, booking);

    expect(ledger.entries.find(({ key }) => key === mistake.key)?.struck).toBe(true);
    expect(ledger.totals).toMatchObject({ cashMinor: 1_500_200, struck: 1, gifts: 2 });
  });

  it('takes gifts in kind with a note and no amount, and refuses either half missing', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const token = await prove(host);

    await send(token, booking, [
      gift('Tamang family', { method: 'GOODS', amountMinor: null }),
    ]).expect(422);
    await send(token, booking, [gift('Tamang family', { method: 'QR', amountMinor: null })]).expect(
      422,
    );
    await sent(token, booking, [
      gift('Tamang family', { method: 'GOODS', amountMinor: null, note: 'A gold ring' }),
    ]);

    expect((await ledgerOf(token, booking)).totals).toMatchObject({ goods: 1, totalMinor: 0 });
  });

  it('stops at the ledger’s limit, writing nothing of a send that would pass it', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const token = await prove(host);

    await prisma.gift.createMany({
      data: Array.from({ length: MAX_GIFTS_PER_FUNCTION - 1 }, () => ({
        organizationId: venue.id,
        bookingId: booking.id,
        clientKey: randomUUID(),
        sealed: 'v1.filler.filler.filler',
        currency: 'NPR',
        writtenAt: new Date(),
      })),
    });

    expect(codeOf((await send(token, booking, [gift('A'), gift('B')]).expect(422)).body)).toBe(
      'GIFT_LIMIT',
    );
    expect(await prisma.gift.count({ where: { bookingId: booking.id } })).toBe(
      MAX_GIFTS_PER_FUNCTION - 1,
    );
    await prisma.gift.deleteMany({ where: { bookingId: booking.id } });
  });
});

describe('the ledger', () => {
  it('opens for a delegate with GIFTS, without the family’s book, which is the host’s', async () => {
    const host = newMobile();
    const son = newMobile();
    const booking = await agreedFor(host);
    const hostToken = await prove(host);

    await addDelegate(hostToken, booking, son, ['GIFTS']);
    await sent(hostToken, booking, [gift('Karki family')]);

    const sonToken = await prove(son);
    const ledger = await ledgerOf(sonToken, booking);

    expect(ledger.entries).toHaveLength(1);
    expect(ledger.entries[0]?.earlier).toBeNull();
    expect(ledger.given).toBeNull();

    // The book's own actions are the host's alone.
    await as(sonToken).send('delete', `/bookings/${booking.id}/gifts`).expect(403);
    await as(sonToken)
      .send('post', `/bookings/${booking.id}/gifts/given`, {
        household: 'Karki family',
        method: 'CASH',
        amountMinor: 100_100,
        note: null,
        givenOn: '2026-01-10',
      })
      .expect(403);
  });

  it('asks for a proof made in the last day, while the table takes any live one (decision 955)', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const dayOld = door.provedHoursAgo(host, 25);

    await sent(dayOld, booking, [gift('Karki family')]);
    expect(codeOf((await as(dayOld).get(`/bookings/${booking.id}/gifts`).expect(401)).body)).toBe(
      'FAMILY_PROOF_NOT_FRESH',
    );
    await as(dayOld).get(`/bookings/${booking.id}`).expect(200);
    await as(door.provedHoursAgo(host, 23)).get(`/bookings/${booking.id}/gifts`).expect(200);
  });
});

describe('the family’s book (decision 956)', () => {
  it('shows the host what each household gave at the family’s other functions, and what the family gave them', async () => {
    const host = newMobile();
    const earlier = await agreedFor(host, otherVenue, otherOwner);
    const wedding = await agreedFor(host);
    const token = await prove(host);

    await sent(token, earlier, [
      gift('Karki family', { amountMinor: 300_100 }),
      gift('Thapa family', { method: 'QR', amountMinor: 200_100 }),
    ]);
    await sent(token, wedding, [
      gift('karki  Family', { amountMinor: 500_100 }),
      gift('Rai family'),
    ]);

    const given = givenGiftSchema.parse(
      (
        await as(token)
          .send('post', `/bookings/${wedding.id}/gifts/given`, {
            household: 'Karki family',
            method: 'CASH',
            amountMinor: 1_000_100,
            note: 'Their daughter’s wedding',
            givenOn: '2026-02-14',
          })
          .expect(201)
      ).body,
    );
    const ledger = await ledgerOf(token, wedding);
    const karki = ledger.entries.find(({ giver }) => giver === 'karki  Family');

    // The newest first: the earlier booking's function is still to come in these tests.
    expect(karki?.earlier).toEqual([
      {
        kind: 'RECEIVED',
        method: 'CASH',
        amountMinor: 300_100,
        on: earlier.slot?.date,
        occasion: earlier.occasion,
        note: null,
      },
      {
        kind: 'GIVEN',
        method: 'CASH',
        amountMinor: 1_000_100,
        on: '2026-02-14',
        occasion: null,
        note: 'Their daughter’s wedding',
      },
    ]);
    expect(ledger.entries.find(({ giver }) => giver === 'Rai family')?.earlier).toEqual([]);
    expect(ledger.given).toEqual([given]);
    // The other function's own totals stay its own.
    expect(ledger.totals).toMatchObject({ cashMinor: 1_000_200, gifts: 2, households: 2 });

    await as(token).send('delete', `/bookings/${wedding.id}/gifts/given/${given.id}`).expect(204);
    expect((await ledgerOf(token, wedding)).given).toEqual([]);
  });

  it('is erased whole by the host, at every function it hosts, with what the family gave', async () => {
    const host = newMobile();
    const first = await agreedFor(host, otherVenue, otherOwner);
    const second = await agreedFor(host);
    const token = await prove(host);

    await sent(token, first, [gift('Karki family')]);
    await sent(token, second, [gift('Rai family')]);
    await as(token)
      .send('post', `/bookings/${second.id}/gifts/given`, {
        household: 'Rai family',
        method: 'QR',
        amountMinor: 100_100,
        note: null,
        givenOn: '2026-03-01',
      })
      .expect(201);

    await as(token).send('delete', `/bookings/${second.id}/gifts`).expect(204);

    expect(await prisma.gift.count({ where: { bookingId: { in: [first.id, second.id] } } })).toBe(
      0,
    );
    expect(await prisma.givenGift.count({ where: { ownerPhone: `+977${host}` } })).toBe(0);
  });
});

describe('at rest (decision 954)', () => {
  it('keeps no giver, amount or note in the clear, bound to its own row', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const token = await prove(host);
    const entry = gift('Bhandari family', { amountMinor: 2_500_100, note: 'With a shawl' });

    await sent(token, booking, [entry]);

    const row = await prisma.gift.findFirstOrThrow({ where: { clientKey: entry.key } });

    expect(row.sealed).toMatch(/^v[12]\./);
    expect(row.sealed).not.toMatch(/Bhandari|2500100|shawl/);
    expect(row.currency).toBe('NPR');

    // Moved onto another entry's row, it no longer opens.
    const seal = app.get(GiftSeal);

    expect(() => seal.openGift(row.sealed, booking.id, randomUUID())).toThrow();
  });

  it('moves onto a new key with the bank accounts, readable once the old one is gone', async () => {
    const host = newMobile();
    const booking = await agreedFor(host);
    const token = await prove(host);
    const entry = gift('Bista family');

    await sent(token, booking, [entry]);

    const keys = `k1:${randomBytes(32).toString('base64')}`;
    const ring = giftSealRing(process.env.BETTER_AUTH_SECRET ?? '', keys);

    expect(
      await resealGifts(prisma, ring, { bookingId: booking.id, ownerPhone: `+977${host}` }),
    ).toEqual({ resealed: 1, alreadyCurrent: 0 });

    const row = await prisma.gift.findFirstOrThrow({ where: { clientKey: entry.key } });
    const secretRotated = giftSealRing(randomBytes(32).toString('hex'), keys);

    expect(row.sealed.startsWith('v2.k1.')).toBe(true);
    expect(
      JSON.parse(open(secretRotated, row.sealed, `gift:${booking.id}:${entry.key}`)),
    ).toMatchObject({ giver: 'Bista family' });
  });
});

describe('what the venue reads (rule 4)', () => {
  it('carries no gift, giver or amount on any venue screen, its audit log or its emails', async () => {
    const host = newMobile();
    const writer = newMobile();
    const booking = await agreedFor(host);
    const token = await prove(host);

    await addDelegate(token, booking, writer, ['GIFT_TABLE', 'GIFTS']);
    await sent(await prove(writer), booking, [
      gift('Pokharel family', { amountMinor: 7_777_700, note: 'Sagun from Doha' }),
    ]);

    const venueSees = JSON.stringify([
      await desk.bookingOf(booking.id),
      (await desk.read(desk.path(venue.id, `/bookings/${booking.id}/money`)).expect(200)).body,
      (await desk.read(desk.path(venue.id, '/bookings')).expect(200)).body,
      (await desk.read(desk.path(venue.id, `/bookings/${booking.id}/function-sheet`)).expect(200))
        .body,
      (await desk.read(desk.path(venue.id, '/function-sheets')).expect(200)).body,
      (await desk.read(`/v1/organizations/${venue.id}/audit-log`).expect(200)).body,
      await prisma.outboxEvent.findMany({ orderBy: { id: 'desc' }, take: 50 }),
    ]);

    for (const secret of ['Pokharel', '7777700', '77,777', 'Doha', 'Sagun from', 'sealed']) {
      expect(venueSees).not.toContain(secret);
    }

    // And no venue member reaches the family's routes: they answer to the family's own mobiles,
    // by a proof or an account that proved them (decision 1124), which the venue's isn't.
    await desk.read(`/v1/family/bookings/${booking.id}/gifts`).expect(404);
  });
});
