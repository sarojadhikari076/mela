import { randomUUID } from 'node:crypto';

import {
  familyGuestsSchema,
  householdSchema,
  scanResultSchema,
  type BookingView,
  type Slot,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { BOOKING_CHANGED_TOPIC } from '../src/modules/bookings/index.js';

import { createAccount, type Account } from './support/accounts.js';
import { MoneyDesk } from './support/booking-money.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { FamilyDesk } from './support/family-desk.js';
import { familyCodeHandler, functionFollower } from './support/handlers.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * A function follows its booking (doc 22, P2c; decision 934). Every step that confirms, moves,
 * renames or cancels a booking writes `booking.changed` to the outbox in its own transaction, and
 * the worker makes the function's event and passes match the booking as it now stands: confirmed,
 * the households that answered while it was held get their passes; moved, the event moves with
 * it; cancelled, the passes not yet used are revoked and the event is taken off the door's list.
 * Delivery is at least once, so running every event again changes nothing.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let sms: FakeSms;
let owner: Account;
let venue: Venue;
let handler: ReturnType<typeof familyCodeHandler>;
let follower: ReturnType<typeof functionFollower>;

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const quotes = new QuoteDesk({ app: () => app, venue: () => venue, desk });
const cash = new MoneyDesk(desk, () => venue);
const family = new FamilyDesk({
  app: () => app,
  sms: () => sms,
  handler: () => handler,
  desk,
  venue: () => venue,
  owner: () => owner,
});
const { prove, asFamily, invitation } = family;

/** Runs the worker's handler on every `booking.changed` this booking has written, in order. */
async function followed(booking: BookingView) {
  const events = await prisma.outboxEvent.findMany({
    where: { topic: BOOKING_CHANGED_TOPIC, payload: { path: ['bookingId'], equals: booking.id } },
    orderBy: { createdAt: 'asc' },
  });

  for (const { payload } of events) {
    await follower.follow(payload);
  }

  return events.length;
}

/** A held booking whose family agreed its quote by code, waiting for the advance. */
async function agreedAndHeld() {
  const phone = quotes.newMobile();
  const held = await quotes.heldBooking(phone);
  const quoted = await quotes.quoteOf(held.id);
  const { call } = quotes.family(quoted);

  await call('post', '/code').expect(200);
  await call('post', '/accept', { code: sms.codeFor(phone) ?? '' }).expect(200);

  return { booking: await desk.bookingOf(held.id), token: await prove(phone) };
}

const invite = async (token: string, booking: BookingView, invited: number) =>
  householdSchema.parse(
    (
      await asFamily(token)
        .send('post', `/bookings/${booking.id}/households`, {
          name: `Rana household ${randomUUID().slice(0, 4)}`,
          invited,
          phone: '',
          country: 'NP',
        })
        .expect(201)
    ).body,
  );

/** The advance seen paid, which confirms the booking (decision 702). */
async function confirmed(booking: BookingView) {
  await cash.recorded(booking.id, { amountMinor: booking.advanceMinor ?? 0, seen: true });

  const now = await desk.bookingOf(booking.id);

  expect(now.status).toBe('CONFIRMED');

  return now;
}

/** Households that answered while held, then the booking confirmed and followed. */
async function confirmedWithPasses() {
  const { booking, token } = await agreedAndHeld();
  const rana = await invite(token, booking, 4);
  const thapa = await invite(token, booking, 3);

  await invitation(rana.link).answer(3).expect(200);
  await invitation(thapa.link).answer(2).expect(200);
  await followed(await confirmed(booking));

  return { booking: await desk.bookingOf(booking.id), token, rana, thapa };
}

const functionOf = (booking: BookingView) =>
  prisma.functionEvent.findUniqueOrThrow({ where: { bookingId: booking.id } });

const passesOf = async (booking: BookingView) =>
  prisma.issuedTicket.findMany({
    where: { eventId: (await functionOf(booking)).eventId },
    orderBy: { id: 'asc' },
  });

/** Everything the follower could change, to compare before and after a replay. */
async function snapshot(booking: BookingView) {
  const made = await functionOf(booking);
  const event = await prisma.event.findUniqueOrThrow({
    where: { id: made.eventId },
    include: { occurrences: true },
  });

  return {
    status: event.status,
    version: event.version,
    occurrences: event.occurrences.map(({ startsAt, endsAt }) => [startsAt, endsAt]),
    passes: (await passesOf(booking)).map(({ id, status, admits }) => [id, status, admits]),
    events: await prisma.functionEvent.count({ where: { bookingId: booking.id } }),
  };
}

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
  handler = familyCodeHandler(app, fakeEmails().sender, sms.sender);
  follower = functionFollower(app);
  owner = await createAccount(app);
  venue = await desk.createVenue(owner);
  await quotes.setUpCard();
});

beforeEach(() => {
  sms.reset();
});

afterAll(async () => {
  await app.close();
});

describe('a booking confirmed', () => {
  it('gives the households that answered while it was held their passes', async () => {
    const { booking, token, rana, thapa } = await confirmedWithPasses();
    const guests = familyGuestsSchema.parse(
      (await asFamily(token).get(`/bookings/${booking.id}/guests`).expect(200)).body,
    );

    expect(guests.households.every(({ hasPass }) => hasPass)).toBe(true);
    expect((await passesOf(booking)).map(({ admits }) => admits).toSorted((a, b) => a - b)).toEqual(
      [3, 4],
    );
    expect((await invitation(rana.link).get().expect(200)).body).toMatchObject({
      pass: { admits: 4 },
    });
    expect((await invitation(thapa.link).get().expect(200)).body).toMatchObject({
      pass: { admits: 3 },
    });
  });

  it('gives no pass to a household that said none are coming, or hasn’t answered', async () => {
    const { booking, token } = await agreedAndHeld();
    const none = await invite(token, booking, 2);

    await invite(token, booking, 5);
    await invitation(none.link).answer(0).expect(200);
    await followed(await confirmed(booking));

    expect(await prisma.functionEvent.count({ where: { bookingId: booking.id } })).toBe(0);
  });
});

describe('a booking moved', () => {
  it('moves its function’s event to the new day, so the door lists it then', async () => {
    const { booking } = await confirmedWithPasses();
    const to: Slot = { hallId: venue.hallA, shiftId: venue.evening, date: desk.freshDate() };
    const before = await snapshot(booking);

    await desk.send('post', desk.path(venue.id, `/bookings/${booking.id}/move`), to).expect(200);
    await followed(booking);

    const after = await snapshot(booking);
    const [startsAt] = after.occurrences[0] ?? [];

    expect(startsAt?.toISOString().slice(0, 10)).toBe(to.date);
    expect(after.occurrences).not.toEqual(before.occurrences);
    // The passes are the same passes, still valid.
    expect(after.passes).toEqual(before.passes);
  });
});

describe('a booking cancelled', () => {
  it('revokes the passes not yet used and takes the event off the door’s list', async () => {
    const { booking } = await confirmedWithPasses();
    const made = await functionOf(booking);
    const [used, unused] = await passesOf(booking);
    const scan = (ticketId: string) =>
      desk
        .send('post', `/v1/organizations/${venue.id}/events/${made.eventId}/checkin/scans`, {
          ticketId,
          clientId: randomUUID(),
        })
        .expect(200);

    await scan(used?.id ?? '');
    await desk
      .send('post', desk.path(venue.id, `/bookings/${booking.id}/cancel`), { reason: 'Postponed' })
      .expect(200);
    await followed(booking);

    const passes = await passesOf(booking);
    const event = await prisma.event.findUniqueOrThrow({ where: { id: made.eventId } });

    expect(passes.find(({ id }) => id === used?.id)?.status).toBe('VALID');
    expect(passes.find(({ id }) => id === unused?.id)?.status).toBe('VOID');
    expect(event.status).toBe('ARCHIVED');
    expect(scanResultSchema.parse((await scan(unused?.id ?? '')).body).outcome).toBe('VOID');
  });
});

describe('a function’s event', () => {
  it('takes none of the venue’s live or total events, so a full plan still gets its passes', async () => {
    const limits = (limitOverrides: object) =>
      prisma.organizationPolicy.upsert({
        where: { organizationId: venue.id },
        update: { limitOverrides },
        create: { organizationId: venue.id, trustLevel: 'STANDARD', limitOverrides },
      });

    // No room for one more event of the venue's own, live or not (decision 936).
    await limits({ eventsLive: 0, eventsTotal: 0 });

    try {
      const { booking } = await confirmedWithPasses();
      const event = await prisma.event.findUniqueOrThrow({
        where: { id: (await functionOf(booking)).eventId },
      });

      expect(event).toMatchObject({ isFunction: true, status: 'PUBLISHED' });
      expect(await passesOf(booking)).toHaveLength(2);
    } finally {
      await limits({});
    }
  });
});

describe('a replayed booking event', () => {
  it('changes nothing, however many times the worker sees it', async () => {
    const { booking } = await confirmedWithPasses();
    const to: Slot = { hallId: venue.hallA, shiftId: venue.evening, date: desk.freshDate() };

    await desk.send('post', desk.path(venue.id, `/bookings/${booking.id}/move`), to).expect(200);
    await followed(booking);

    const moved = await snapshot(booking);

    expect(await followed(booking)).toBeGreaterThanOrEqual(2);
    expect(await snapshot(booking)).toEqual(moved);

    await desk
      .send('post', desk.path(venue.id, `/bookings/${booking.id}/cancel`), { reason: 'Postponed' })
      .expect(200);
    await followed(booking);

    const cancelled = await snapshot(booking);

    await followed(booking);
    expect(await snapshot(booking)).toEqual(cancelled);
  });
});
