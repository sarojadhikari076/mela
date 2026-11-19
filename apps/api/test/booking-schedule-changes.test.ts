import { bookingSchema, type BookingView } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createAccount, type Account } from './support/accounts.js';
import { MoneyDesk } from './support/booking-money.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * A booking's money after an agreed change (doc 22, P1g with P1f; decisions 728 and 729). The
 * payment schedule follows a new total and a new function day, keeping its payers and the day its
 * advance was first asked; paid beyond a lowered total reads as paid over; and a cancelled
 * booking's payments, settled by its terms, can no longer be voided.
 */
let app: INestApplication<App>;
let owner: Account;
let venue: Venue;
let sms: FakeSms;

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const quotes = new QuoteDesk({ app: () => app, venue: () => venue, desk });
const cash = new MoneyDesk(desk, () => venue);
const { path, send, codeOf, freshDate } = desk;

/** The family accepts the booking's open quote with the code texted to its number. */
async function accept(booking: BookingView, phone: string) {
  const { call } = quotes.family(booking);

  await call('post', '/code').expect(200);
  await call('post', '/accept', { code: sms.codeFor(phone) ?? '' }).expect(200);

  return desk.bookingOf(booking.id);
}

/** A booking the family agreed, its advance seen, with a schedule two relatives share. */
async function scheduledBooking() {
  const phone = quotes.newMobile();
  const held = await quotes.heldBooking(phone);
  const agreed = await accept(await quotes.quoteOf(held.id), phone);

  await cash
    .schedule(agreed.id, {
      payers: [
        { name: 'Hari Shrestha', shareBp: 6_000 },
        { name: 'Gopal Shrestha', shareBp: 4_000 },
      ],
    })
    .expect(200);
  await cash.recorded(agreed.id, { amountMinor: agreed.advanceMinor ?? 0, seen: true });

  return { booking: await desk.bookingOf(agreed.id), phone };
}

/** Changes the plate count and has the family accept the new total. */
async function agreePlates(booking: BookingView, phone: string, plates: number) {
  const changed = bookingSchema.parse(
    (await send('put', path(venue.id, `/bookings/${booking.id}/guarantee`), { plates }).expect(200))
      .body,
  );

  return accept(changed, phone);
}

const advanceDay = async (bookingId: string) =>
  (await cash.moneyOf(bookingId)).instalments.find(({ stage }) => stage === 'ADVANCE')?.dueOn;

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  owner = await createAccount(app);
  venue = await desk.createVenue(owner);
  await quotes.setUpCard();
});

afterAll(async () => {
  await app.close();
});

describe('the schedule after an agreed change', () => {
  it('follows a higher total, in the same shares, the advance still due the day it was asked', async () => {
    const { booking, phone } = await scheduledBooking();
    const firstAsked = await advanceDay(booking.id);

    const changed = await agreePlates(booking, phone, 400);
    const money = await cash.moneyOf(booking.id);

    expect(changed.totalMinor).toBeGreaterThan(booking.totalMinor ?? 0);
    expect(money.totalMinor).toBe(changed.totalMinor);
    expect(await advanceDay(booking.id)).toBe(firstAsked);
    expect(new Set(money.instalments.map(({ payer }) => payer))).toEqual(
      new Set(['Hari Shrestha', 'Gopal Shrestha']),
    );
    expect(money.dueMinor).toBe((changed.totalMinor ?? 0) - money.paidMinor);
  });

  it('moves the balance with the function day', async () => {
    const { booking } = await scheduledBooking();
    const date = freshDate();

    await send('post', path(venue.id, `/bookings/${booking.id}/move`), {
      hallId: venue.hallA,
      shiftId: venue.evening,
      date,
    }).expect(200);

    const balance = (await cash.moneyOf(booking.id)).instalments.find(
      ({ stage }) => stage === 'BALANCE',
    );
    const sevenBefore = new Date(Date.parse(`${date}T00:00:00Z`) - 7 * 86_400_000)
      .toISOString()
      .slice(0, 10);

    expect(balance?.dueOn).toBe(sevenBefore);
  });

  it('reads money paid beyond a lowered total as paid over, with nothing due', async () => {
    const { booking, phone } = await scheduledBooking();
    const rest = (booking.totalMinor ?? 0) - (booking.advanceMinor ?? 0);

    await cash.recorded(booking.id, { amountMinor: rest, seen: true });

    const lowered = await agreePlates(booking, phone, 250);
    const money = await cash.moneyOf(booking.id);

    expect(money).toMatchObject({ totalMinor: lowered.totalMinor, dueMinor: 0 });
    expect(money.overpaidMinor).toBe((booking.totalMinor ?? 0) - (lowered.totalMinor ?? 0));
  });

  it('leaves a booking with no schedule without one', async () => {
    const phone = quotes.newMobile();
    const held = await quotes.heldBooking(phone);
    const agreed = await accept(await quotes.quoteOf(held.id), phone);

    await cash.recorded(agreed.id, { amountMinor: agreed.advanceMinor ?? 0, seen: true });
    await agreePlates(await desk.bookingOf(agreed.id), phone, 350);

    expect((await cash.moneyOf(agreed.id)).instalments).toEqual([]);
  });
});

describe('a cancelled booking’s payments', () => {
  it('can’t be voided once its money is settled by the terms', async () => {
    const { booking } = await scheduledBooking();
    const [payment] = (await cash.moneyOf(booking.id)).payments;

    await send('post', path(venue.id, `/bookings/${booking.id}/cancel`), {
      reason: 'Moved the wedding abroad',
    }).expect(200);

    expect(codeOf((await cash.void(booking.id, payment?.id ?? '').expect(409)).body)).toBe(
      'PAYMENT_AFTER_CANCELLATION',
    );
    expect((await cash.moneyOf(booking.id)).payments[0]?.status).toBe('CONFIRMED');
  });

  it('takes no more money and keeps its schedule once cancelled (decision 823)', async () => {
    const { booking } = await scheduledBooking();
    const before = await cash.moneyOf(booking.id);

    await send('post', path(venue.id, `/bookings/${booking.id}/cancel`), {
      reason: 'The family moved the pasni to their village',
    }).expect(200);

    const refused = [
      await cash.record(booking.id, { seen: true }).expect(409),
      await cash.schedule(booking.id).expect(409),
    ];

    expect(refused.map(({ body }) => codeOf(body))).toEqual([
      'BOOKING_STATUS_CONFLICT',
      'BOOKING_STATUS_CONFLICT',
    ]);

    const after = await cash.moneyOf(booking.id);

    expect(after.payments).toHaveLength(before.payments.length);
    expect(after.instalments).toEqual(before.instalments);
  });
});
