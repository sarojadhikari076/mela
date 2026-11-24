import { hallSchema, problemSchema, shiftSchema, type BookingView } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import { BookingCurrencyChangedError } from '../src/modules/bookings/domain/booking-errors.js';
import { BookingsRepository } from '../src/modules/bookings/infrastructure/bookings.repository.js';

import { createAccount, type Account } from './support/accounts.js';
import { MoneyDesk } from './support/booking-money.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * A venue can't move the ground under a booking (decision 678): while a booking stands from today
 * on (held, confirmed or completed), its shift's times, its combined hall's parts and the hall or
 * shift itself stay as they were, because its hall blocks were written from them. A name, a
 * capacity or a rent can always change, and so can anything nobody stands on.
 */
let app: INestApplication<App>;
let dropDatabase: () => Promise<void>;
let owner: Account;
let venue: Venue;
let stranger: Account;

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const { path, send, freshDate, logEnquiry, createVenue } = desk;

const HALL = { seatedCapacity: 300, floatingCapacity: 400, rents: [] };
const LATE = { name: 'Late', startMinute: 18 * 60, endMinute: 23 * 60 };

const at = (rest: string) => path(venue.id, rest);

async function newShift(): Promise<string> {
  return shiftSchema.parse((await send('post', at('/shifts'), LATE).expect(201)).body).id;
}

async function newHall(name: string, partIds: string[] = []): Promise<string> {
  const response = await send('post', at('/halls'), { ...HALL, name, partIds }).expect(201);

  return hallSchema.parse(response.body).id;
}

/** A booking held in that hall for that shift, on a day of its own well ahead. */
async function standOn(hallId: string, shiftId: string): Promise<BookingView> {
  return logEnquiry(venue.id, { slot: { hallId, shiftId, date: freshDate() }, then: 'HOLD' });
}

const release = (booking: BookingView) =>
  send('post', at(`/bookings/${booking.id}/release`)).expect(200);

/** The refusal, with how many bookings stand on it. */
function refused(body: unknown) {
  const problem = problemSchema.parse(body);

  return { code: problem.code, count: problem.meta?.count, detail: problem.detail };
}

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('venue_standing_bookings');
  app = await createHttpApp();
  await assertOwnDatabase(app, 'venue_standing_bookings');
  owner = await createAccount(app);
  venue = await createVenue(owner);
  stranger = await createAccount(app);
  await createVenue(stranger);
});

afterAll(async () => {
  await app.close();
  await dropDatabase();
});

describe('a shift a booking stands on', () => {
  it('keeps its times, but may be renamed, and moves once nobody stands on it', async () => {
    const shiftId = await newShift();
    const booking = await standOn(venue.hallA, shiftId);

    const response = await send('patch', at(`/shifts/${shiftId}`), {
      ...LATE,
      endMinute: 24 * 60,
    }).expect(409);

    expect(refused(response.body)).toEqual({
      code: 'BOOKINGS_STAND_ON_IT',
      count: 1,
      detail:
        '1 booking from today on uses this shift. Move or cancel it first, or add a new shift.',
    });
    await send('patch', at(`/shifts/${shiftId}`), { ...LATE, name: 'Late night' }).expect(200);

    await release(booking);
    await send('patch', at(`/shifts/${shiftId}`), { ...LATE, endMinute: 24 * 60 }).expect(200);
  });

  it('stays until nobody stands on it', async () => {
    const shiftId = await newShift();
    const booking = await standOn(venue.hallA, shiftId);

    await send('delete', at(`/shifts/${shiftId}`)).expect(409);
    await release(booking);
    await send('delete', at(`/shifts/${shiftId}`)).expect(204);
  });
});

describe('a hall a booking stands on', () => {
  it('stays until nobody stands on it, and says how many do', async () => {
    const hallId = await newHall('Basant');
    const first = await standOn(hallId, venue.evening);
    const second = await standOn(hallId, venue.morning);

    const response = await send('delete', at(`/halls/${hallId}`)).expect(409);

    expect(refused(response.body)).toMatchObject({ code: 'BOOKINGS_STAND_ON_IT', count: 2 });
    expect(refused(response.body).detail).toBe(
      '2 bookings from today on use this hall. Move or cancel them first, or add a new hall.',
    );

    await release(first);
    await release(second);
    await send('delete', at(`/halls/${hallId}`)).expect(204);
  });

  it('keeps a combined hall’s parts, but takes a new name, capacity or rent', async () => {
    const [north, south, east] = await Promise.all([
      newHall('North'),
      newHall('South'),
      newHall('East'),
    ]);
    const joined = await newHall('North and South', [north, south]);
    const booking = await standOn(joined, venue.evening);
    const same = { ...HALL, name: 'The Big Hall', partIds: [south, north], seatedCapacity: 650 };

    const response = await send('patch', at(`/halls/${joined}`), {
      ...same,
      partIds: [north, east],
    }).expect(409);

    expect(refused(response.body).code).toBe('BOOKINGS_STAND_ON_IT');
    // The same parts in another order are the same parts.
    await send('patch', at(`/halls/${joined}`), same).expect(200);

    await release(booking);
    await send('patch', at(`/halls/${joined}`), { ...same, partIds: [north, east] }).expect(200);
  });
});

describe('who stands on it', () => {
  it('counts a confirmed booking, but not an enquiry, a cancelled one or one already past', async () => {
    const prisma = app.get(PrismaService);
    const hallId = await newHall('Chaitra');
    const confirmed = await standOn(hallId, venue.evening);

    // What P1e and P1f's confirmation will write; the seed's confirmed bookings are written so too.
    await prisma.booking.update({
      where: { id: confirmed.id },
      data: { status: 'CONFIRMED', heldUntil: null, confirmedAt: new Date() },
    });
    await logEnquiry(venue.id, {
      slot: { hallId, shiftId: venue.morning, date: freshDate() },
      then: 'NOTHING',
    });
    await send('delete', at(`/halls/${hallId}`)).expect(409);

    // The same booking, its day past: what was done there stays done.
    await prisma.booking.update({
      where: { id: confirmed.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        date: new Date('2026-01-10T00:00:00Z'),
      },
    });
    await send('delete', at(`/halls/${hallId}`)).expect(204);
  });
});

describe('another venue', () => {
  it('finds nothing to change, and learns nothing of the bookings that stand on it', async () => {
    const shiftId = await newShift();
    const hallId = await newHall('Phalgun');

    await standOn(hallId, shiftId);

    for (const response of [
      await send('delete', at(`/halls/${hallId}`), undefined, stranger),
      await send('delete', at(`/shifts/${shiftId}`), undefined, stranger),
      await send('patch', at(`/shifts/${shiftId}`), LATE, stranger),
    ]) {
      // Not a member, so the organisation isn't there for it, and no count leaks out.
      expect(response.status).toBe(404);
      expect(problemSchema.parse(response.body).code).not.toBe('BOOKINGS_STAND_ON_IT');
    }

    expect((await send('delete', at(`/halls/${hallId}`)).expect(409)).status).toBe(409);
  });

  it('can’t reach this venue’s hall or shift from its own, which says it isn’t there', async () => {
    const shiftId = await newShift();
    const hallId = await newHall('Magh');
    const strangersVenue = (await createVenue(stranger)).id;
    const theirs = (rest: string) => path(strangersVenue, rest);

    await standOn(hallId, shiftId);

    for (const response of [
      await send('delete', theirs(`/halls/${hallId}`), undefined, stranger),
      await send('delete', theirs(`/shifts/${shiftId}`), undefined, stranger),
      await send('patch', theirs(`/shifts/${shiftId}`), LATE, stranger),
    ]) {
      expect([response.status, problemSchema.parse(response.body).code]).toEqual([
        404,
        'VENUE_ITEM_NOT_FOUND',
      ]);
    }
  });
});

/*
 * A venue's currency is part of the ground too (decision 1066): a standing booking's quote,
 * advance and payments are all in the currency it was agreed in, and a payment is recorded in the
 * venue's, so the venue keeps its currency until none stands.
 */
describe('a venue’s currency', () => {
  let ownOwner: Account;
  let ownVenue: Venue;
  const own = new BookingDesk({ app: () => app, owner: () => ownOwner, venue: () => ownVenue });
  const setCurrency = (currency: string) =>
    own.send('patch', `/v1/organizations/${ownVenue.id}`, { currency });
  const currencyOf = async () =>
    (await app.get(PrismaService).organization.findUniqueOrThrow({ where: { id: ownVenue.id } }))
      .currency;

  beforeAll(async () => {
    ownOwner = await createAccount(app);
    ownVenue = await own.createVenue(ownOwner);
  });

  it('stays while a booking stands, and changes once none does', async () => {
    const booking = await own.logEnquiry(ownVenue.id, {
      slot: { hallId: ownVenue.hallA, shiftId: ownVenue.morning, date: own.freshDate() },
      then: 'HOLD',
    });

    const response = await setCurrency('GBP').expect(409);

    expect(refused(response.body)).toMatchObject({ code: 'BOOKINGS_STILL_STANDING', count: 1 });
    expect(await currencyOf()).toBe('NPR');

    await own.send('post', own.path(ownVenue.id, `/bookings/${booking.id}/release`)).expect(200);
    await setCurrency('GBP').expect(200);
    expect(await currencyOf()).toBe('GBP');
  });

  /*
   * A booking keeps the currency its money was agreed and paid in (decision 1079), so a function
   * from before a change still reads in its own currency, and the database refuses a payment in
   * any other.
   */
  it('keeps a past booking’s money in its own currency after the venue changes', async () => {
    const money = new MoneyDesk(own, () => ownVenue);
    const prisma = app.get(PrismaService);
    const booking = await own.logEnquiry(ownVenue.id, {
      slot: { hallId: ownVenue.hallA, shiftId: ownVenue.evening, date: own.freshDate() },
      then: 'HOLD',
    });

    await money.recorded(booking.id, { amountMinor: 500_00, seen: true });
    // The function took place last year, so nothing stands in the way of a change.
    await prisma.booking.update({
      where: { id: booking.id },
      data: { status: 'COMPLETED', heldUntil: null, date: new Date('2025-11-01T00:00:00Z') },
    });
    await setCurrency('NPR').expect(200);

    const after = await money.moneyOf(booking.id);

    expect(after.currency).toBe('GBP');
    expect(
      (await prisma.bookingPayment.findMany({ where: { bookingId: booking.id } })).map(
        ({ currency }) => currency,
      ),
    ).toEqual(['GBP']);
    // A payment in any other currency is refused by the database itself.
    await expect(
      prisma.$executeRaw`
        INSERT INTO booking_payment (id, organization_id, booking_id, client_key, amount_minor,
          currency, method, payer, received_by_id, received_by_name)
        SELECT gen_random_uuid(), organization_id, booking_id, 'in-rupees', amount_minor, 'NPR', method, payer,
          received_by_id, received_by_name
        FROM booking_payment WHERE booking_id = ${booking.id}::uuid`,
    ).rejects.toThrow(/foreign key/i);
    // And a quote in the venue's new currency can't be put against that money.
    await expect(
      app.get(ClsService).run(() => {
        app.get(TenantContext).enter(ownVenue.id);

        return app
          .get(TenantPrismaService)
          .client.$transaction((transaction) =>
            app.get(BookingsRepository).takeCurrency(transaction, booking.id, 'NPR'),
          );
      }),
    ).rejects.toBeInstanceOf(BookingCurrencyChangedError);
  });

  it('moves a booking with no money on it to the venue’s new currency with its first quote', async () => {
    const prisma = app.get(PrismaService);
    const quotes = new QuoteDesk({ app: () => app, venue: () => ownVenue, desk: own });
    const slot = { hallId: ownVenue.hallB, shiftId: ownVenue.evening, date: own.freshDate() };
    const booking = await own.logEnquiry(ownVenue.id, { slot });
    const currencyOfBooking = async () =>
      (await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).currency;

    expect(await currencyOfBooking()).toBe('NPR');
    await setCurrency('GBP').expect(200);
    await quotes.setUpCard();
    await own.hold(ownVenue.id, booking.id, slot).expect(200);

    const quoted = await quotes.quoteOf(booking.id);

    expect(quoted.quote?.currency).toBe('GBP');
    expect(await currencyOfBooking()).toBe('GBP');
  });
});
