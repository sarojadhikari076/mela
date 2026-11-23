import {
  bookingSchema,
  cancellationPreviewSchema,
  type BookingView,
  type Slot,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { createAccount, type Account } from './support/accounts.js';
import { MoneyDesk } from './support/booking-money.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * Changes to a booking the family agreed (doc 22, P1g; decisions 707 to 710): moving the date
 * re-blocks the hall in one step under the exclusion constraint and re-quotes a different price;
 * the plate count changes until the terms' final count is due; cancelling settles by the terms the
 * family agreed, recording what is kept, refunded and unpaid; and a voided payment never unconfirms
 * a booking.
 */
let app: INestApplication<App>;
let owner: Account;
let venue: Venue;
let sms: FakeSms;

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const quotes = new QuoteDesk({ app: () => app, venue: () => venue, desk });
const cash = new MoneyDesk(desk, () => venue);
const { path, read, send, codeOf, freshDate, stateOf } = desk;

/** 1 Chaitra 2083 is 15 March 2027: the card charges 10% more all that month. */
const CHAITRA_DAY = '2027-03-25';

const bookingOf = (body: unknown) => bookingSchema.parse(body);

/** The family accepts the booking's open quote with the code texted to its number. */
async function accept(booking: BookingView, phone: string) {
  const { call } = quotes.family(booking);

  await call('post', '/code').expect(200);
  await call('post', '/accept', { code: sms.codeFor(phone) ?? '' }).expect(200);

  return desk.bookingOf(booking.id);
}

/** A booking the family agreed, its advance seen paid, so CONFIRMED. */
async function confirmedBooking() {
  const phone = quotes.newMobile();
  const held = await quotes.heldBooking(phone);
  const agreed = await accept(await quotes.quoteOf(held.id), phone);

  await cash.recorded(agreed.id, { amountMinor: agreed.advanceMinor ?? 0, seen: true });

  const booking = await desk.bookingOf(agreed.id);

  expect(booking.status).toBe('CONFIRMED');

  return { booking, phone };
}

const move = (bookingId: string, slot: Slot) =>
  send('post', path(venue.id, `/bookings/${bookingId}/move`), slot);

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  owner = await createAccount(app);
  venue = await desk.createVenue(owner);
  await quotes.setUpCard();
  await send('put', path(venue.id, '/terms'), {
    advanceBp: 3_000,
    balanceDueDays: 7,
    holdDays: 3,
    guaranteeDays: 3,
    cancellation: [
      { daysBefore: 30, keepBp: 2_500 },
      { daysBefore: 7, keepBp: 5_000 },
    ],
    notes: '',
  }).expect(200);
  await send('post', path(venue.id, '/peak-prices'), {
    name: 'Chaitra',
    appliesTo: 'MONTHS',
    months: [12],
    upliftBp: 1_000,
    minimumPlates: null,
  }).expect(201);
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await app.close();
});

describe('moving a confirmed booking', () => {
  it('moves the hall in one step, and keeps the agreed quote when the price is the same', async () => {
    const { booking } = await confirmedBooking();
    const from = booking.slot as Slot;
    const to = { ...from, hallId: venue.hallB, date: freshDate() };

    const moved = bookingOf((await move(booking.id, to).expect(200)).body);

    expect(moved).toMatchObject({ status: 'CONFIRMED', slot: to, totalMinor: booking.totalMinor });
    expect(moved.quote?.acceptedAt).not.toBeNull();
    expect(await stateOf(from)).toBe('FREE');
    expect(await stateOf(to)).toBe('CONFIRMED');
  });

  it('is refused by the database onto a taken hall, and stays where it was', async () => {
    const { booking } = await confirmedBooking();
    const { booking: other } = await confirmedBooking();

    const refused = await move(booking.id, other.slot as Slot).expect(409);

    expect(codeOf(refused.body)).toBe('SLOT_TAKEN');
    expect(await stateOf(booking.slot as Slot)).toBe('CONFIRMED');
  });

  it('re-quotes a date that prices differently, and the family’s acceptance makes it the agreed total', async () => {
    const { booking, phone } = await confirmedBooking();
    const to = { ...(booking.slot as Slot), date: CHAITRA_DAY };

    const moved = bookingOf((await move(booking.id, to).expect(200)).body);

    expect(moved.slot).toEqual(to);
    expect(moved.totalMinor).toBe(booking.totalMinor);
    expect(moved.quote).toMatchObject({ acceptedAt: null, peakName: 'Chaitra' });
    expect(moved.quote?.totalMinor).toBeGreaterThan(booking.totalMinor ?? 0);

    const agreed = await accept(moved, phone);

    expect(agreed).toMatchObject({ status: 'CONFIRMED', totalMinor: moved.quote?.totalMinor });
    expect(agreed.quote?.acceptedAt).not.toBeNull();
  });
});

describe('changes that come back to the agreed price, and a lapsed hold', () => {
  it('closes a stale re-quote when the next move prices as agreed', async () => {
    const { booking } = await confirmedBooking();
    const peak = bookingOf(
      (
        await move(booking.id, {
          ...(booking.slot as Slot),
          hallId: venue.hallB,
          date: CHAITRA_DAY,
        }).expect(200)
      ).body,
    );
    const back = bookingOf(
      (await move(booking.id, { ...(booking.slot as Slot), date: freshDate() }).expect(200)).body,
    );

    expect(back.quote?.acceptedAt).not.toBeNull();
    expect(back.quote?.totalMinor).toBe(booking.totalMinor);

    const stale = await quotes.family(peak).call('get').expect(200);

    expect((stale.body as { status: string }).status).toBe('REPLACED');
  });

  it('refuses to change a hold past its time, before the sweep has reached it', async () => {
    const phone = quotes.newMobile();
    const agreed = await accept(await quotes.quoteOf((await quotes.heldBooking(phone)).id), phone);

    await app.get(PrismaService).booking.update({
      where: { id: agreed.id },
      data: { heldUntil: new Date(Date.now() - 60_000) },
    });

    const refused = await move(agreed.id, { ...(agreed.slot as Slot), date: freshDate() }).expect(
      409,
    );

    expect(codeOf(refused.body)).toBe('HOLD_LAPSED');
  });
});

describe('changing the guarantee', () => {
  it('re-quotes the plates, until the terms’ final count is due', async () => {
    const { booking, phone } = await confirmedBooking();
    const guarantee = (plates: number) =>
      send('put', path(venue.id, `/bookings/${booking.id}/guarantee`), { plates });

    const changed = bookingOf((await guarantee(400).expect(200)).body);

    expect(changed.quote).toMatchObject({ plates: 400, acceptedAt: null });
    expect(changed.quote?.totalMinor).toBeGreaterThan(booking.totalMinor ?? 0);
    expect((await accept(changed, phone)).totalMinor).toBe(changed.quote?.totalMinor);

    // Two days before the function, with the final count due three days before.
    const day = new Date(`${booking.slot?.date ?? ''}T06:00:00Z`);

    vi.spyOn(app.get(Clock), 'now').mockReturnValue(new Date(day.getTime() - 2 * 86_400_000));
    expect(codeOf((await guarantee(450).expect(409)).body)).toBe('GUARANTEE_DUE');
  });
});

describe('cancelling by the terms', () => {
  it('records what the agreed terms keep of the money seen, refunds the rest, and frees the hall', async () => {
    const { booking } = await confirmedBooking();
    const total = booking.totalMinor ?? 0;
    const paid = booking.advanceMinor ?? 0;
    // The function is more than 30 days away: the terms keep a quarter of the total.
    const kept = Math.ceil(total * 0.25);
    const settlement = { keepBp: 2_500, keptMinor: kept, refundMinor: paid - kept, unpaidMinor: 0 };
    const preview = await read(path(venue.id, `/bookings/${booking.id}/cancellation`)).expect(200);

    // Shown before staff agree to it, as cancelling then records it (decision 1063).
    expect(cancellationPreviewSchema.parse(preview.body)).toEqual({ settlement });

    const cancelled = bookingOf(
      (
        await send('post', path(venue.id, `/bookings/${booking.id}/cancel`), {
          reason: 'Moved the wedding abroad',
        }).expect(200)
      ).body,
    );

    expect(cancelled).toMatchObject({
      status: 'CANCELLED',
      cancellation: settlement,
    });
    expect(await stateOf(booking.slot as Slot)).toBe('FREE');
  });

  it('keeps what was paid and records the rest as unpaid, closer in', async () => {
    const { booking } = await confirmedBooking();
    const day = new Date(`${booking.slot?.date ?? ''}T06:00:00Z`);

    // Five days before: the 7-day rule keeps half, more than the 30% advance paid.
    vi.spyOn(app.get(Clock), 'now').mockReturnValue(new Date(day.getTime() - 5 * 86_400_000));

    const cancelled = bookingOf(
      (
        await send('post', path(venue.id, `/bookings/${booking.id}/cancel`), { reason: '' }).expect(
          200,
        )
      ).body,
    );
    const half = Math.ceil((booking.totalMinor ?? 0) * 0.5);

    expect(cancelled.cancellation).toEqual({
      keepBp: 5_000,
      keptMinor: booking.advanceMinor,
      refundMinor: 0,
      unpaidMinor: half - (booking.advanceMinor ?? 0),
    });
  });
});

describe('cancelling with money unseen', () => {
  it('waits for a recorded payment to be seen or voided first', async () => {
    const { booking } = await confirmedBooking();

    await cash.recorded(booking.id, { amountMinor: 1_000_000 });

    const refused = await send('post', path(venue.id, `/bookings/${booking.id}/cancel`), {
      reason: '',
    }).expect(409);

    expect(codeOf(refused.body)).toBe('PAYMENTS_WAITING');
  });
});

describe('a voided payment', () => {
  it('leaves a confirmed booking confirmed, with its advance no longer covered', async () => {
    const { booking } = await confirmedBooking();
    const [payment] = (await cash.moneyOf(booking.id)).payments;

    await cash.void(booking.id, payment?.id ?? '').expect(200);

    expect((await desk.bookingOf(booking.id)).status).toBe('CONFIRMED');
    expect((await cash.moneyOf(booking.id)).advanceCovered).toBe(false);
  });
});

describe('tenancy', () => {
  it('lets no other venue move, re-guarantee or cancel our booking', async () => {
    const { booking } = await confirmedBooking();
    const rivalOwner = await createAccount(app);
    const rival = await desk.createVenue(rivalOwner);
    const to = { hallId: rival.hallA, shiftId: rival.evening, date: freshDate() };

    await send('post', path(rival.id, `/bookings/${booking.id}/move`), to, rivalOwner).expect(404);
    await send(
      'put',
      path(rival.id, `/bookings/${booking.id}/guarantee`),
      { plates: 300 },
      rivalOwner,
    ).expect(404);
    await send(
      'post',
      path(rival.id, `/bookings/${booking.id}/cancel`),
      { reason: '' },
      rivalOwner,
    ).expect(404);
    expect((await desk.bookingOf(booking.id)).status).toBe('CONFIRMED');
  });
});
