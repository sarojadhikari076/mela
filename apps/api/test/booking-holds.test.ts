import { bookingSchema, calendarSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { Clock } from '#core/time/clock.js';

import { BookingHolds } from '../src/modules/bookings/index.js';

import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';

/**
 * A booking's hold (doc 22, P1d; decisions 692 to 698): it lasts the venue's hold days and lapses
 * on its own, moves and releases in one step, and a family on the waitlist hears when a slot frees
 * and not when it is taken again. Then enquiries, appointments and the calendar's month.
 *
 * Its own database, because the lapse sweep is global and runs on a moved clock.
 */
let app: INestApplication<App>;
let dropDatabase: () => Promise<void>;
let owner: Account;
let venue: Venue;

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const {
  path,
  read,
  send,
  codeOf,
  freshDate,
  enquiry,
  logEnquiry,
  hold,
  createVenue,
  bookingOf,
  stateOf,
  waitingOn,
  activeBlocks,
} = desk;

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('booking_holds');
  app = await createHttpApp();
  await assertOwnDatabase(app, 'booking_holds');
  owner = await createAccount(app);
  venue = await createVenue(owner);
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await app.close();
  await dropDatabase();
});

describe('a booking’s hold', () => {
  it('lasts the venue’s hold days, then lapses on its own and frees the hall', async () => {
    const slot = { hallId: venue.hallA, shiftId: venue.morning, date: freshDate() };
    const booking = await logEnquiry(venue.id, { slot, then: 'HOLD' });
    const heldUntil = new Date(booking.heldUntil ?? '');

    expect(heldUntil.getTime() - new Date(booking.createdAt).getTime()).toBeCloseTo(
      3 * 86_400_000,
      -4,
    );

    // Due, but not yet swept: the calendar already shows the slot free.
    vi.spyOn(app.get(Clock), 'now').mockReturnValue(new Date(heldUntil.getTime() + 60_000));
    expect(await stateOf(slot)).toBe('FREE');

    await app.get(BookingHolds).lapseDue();

    const lapsed = await bookingOf(booking.id);

    expect(lapsed).toMatchObject({ status: 'ENQUIRY', heldUntil: null, slot });
    expect(lapsed.lapsedAt).not.toBeNull();
    expect(await activeBlocks(slot.hallId, slot.date)).toBe(0);
  });

  it('can be released by hand, and the families waiting on the slot are told', async () => {
    const slot = { hallId: venue.grand, shiftId: venue.evening, date: freshDate() };
    const booking = await logEnquiry(venue.id, { slot, then: 'HOLD' });
    // Waiting on hall A, which the combined hall stands on.
    const partSlot = { ...slot, hallId: venue.hallA };
    const waiting = await logEnquiry(venue.id, { slot: partSlot, then: 'WAITLIST' });

    expect(waiting.status).toBe('ENQUIRY');
    expect(waiting.waitlist).toMatchObject([{ ...partSlot, freedAt: null }]);
    expect(await stateOf(partSlot)).toBe('BLOCKED');
    expect(await waitingOn(partSlot)).toBe(1);

    await send('post', path(venue.id, `/bookings/${booking.id}/release`)).expect(200);

    expect((await bookingOf(waiting.id)).waitlist[0]?.freedAt).not.toBeNull();
    expect(await waitingOn(partSlot)).toBe(0);
  });

  it('keeps the waitlist waiting when a new hold takes a lapsed hold’s slot', async () => {
    const slot = { hallId: venue.hallB, shiftId: venue.evening, date: freshDate() };
    const first = await logEnquiry(venue.id, { slot, then: 'HOLD' });
    const waiting = await logEnquiry(venue.id, { slot, then: 'WAITLIST' });

    // The first hold is past its time but not yet swept, and another family takes the slot.
    vi.spyOn(app.get(Clock), 'now').mockReturnValue(
      new Date(new Date(first.heldUntil ?? '').getTime() + 60_000),
    );
    await logEnquiry(venue.id, { slot, then: 'HOLD' });

    expect((await bookingOf(first.id)).status).toBe('ENQUIRY');
    expect((await bookingOf(waiting.id)).waitlist[0]?.freedAt).toBeNull();
    expect(await waitingOn(slot)).toBe(1);
  });

  it('lets a family wait again on a slot that freed and was taken back', async () => {
    const slot = { hallId: venue.hallA, shiftId: venue.morning, date: freshDate() };
    const first = await logEnquiry(venue.id, { slot, then: 'HOLD' });
    const waiting = await logEnquiry(venue.id, { slot, then: 'WAITLIST' });

    await send('post', path(venue.id, `/bookings/${first.id}/release`)).expect(200);
    expect((await bookingOf(waiting.id)).waitlist[0]?.freedAt).not.toBeNull();

    await logEnquiry(venue.id, { slot, then: 'HOLD' });
    const again = bookingSchema.parse(
      (await send('post', path(venue.id, `/bookings/${waiting.id}/waitlist`), slot).expect(200))
        .body,
    );

    expect(again.waitlist).toMatchObject([{ ...slot, freedAt: null }]);
    expect(await waitingOn(slot)).toBe(1);
  });

  it('refuses the waitlist on a free slot, and a hold on a day already past', async () => {
    const booking = await logEnquiry(venue.id);
    const free = { hallId: venue.hallB, shiftId: venue.morning, date: freshDate() };

    const waitlist = await send(
      'post',
      path(venue.id, `/bookings/${booking.id}/waitlist`),
      free,
    ).expect(409);

    expect(codeOf(waitlist.body)).toBe('SLOT_IS_FREE');

    const past = await hold(venue.id, booking.id, { ...free, date: '2020-01-01' }).expect(422);

    expect(codeOf(past.body)).toBe('SLOT_IN_PAST');
  });

  it('moves a hold to another slot in one step, freeing the first', async () => {
    const first = { hallId: venue.hallA, shiftId: venue.evening, date: freshDate() };
    const second = { ...first, hallId: venue.hallB };
    const booking = await logEnquiry(venue.id, { slot: first, then: 'HOLD' });

    const moved = bookingSchema.parse((await hold(venue.id, booking.id, second).expect(200)).body);

    expect(moved.slot).toEqual(second);
    expect(await stateOf(first)).toBe('FREE');
    expect(await stateOf(second)).toBe('HELD');
  });

  it('cancels with a reason, which frees the hall and can’t be undone', async () => {
    const slot = { hallId: venue.hallB, shiftId: venue.wholeDay, date: freshDate() };
    const booking = await logEnquiry(venue.id, { slot, then: 'HOLD' });

    const cancelled = bookingSchema.parse(
      (
        await send('post', path(venue.id, `/bookings/${booking.id}/cancel`), {
          reason: 'Chose another palace',
        }).expect(200)
      ).body,
    );

    expect(cancelled).toMatchObject({ status: 'CANCELLED', cancelReason: 'Chose another palace' });
    expect(await stateOf(slot)).toBe('FREE');

    const again = await hold(venue.id, booking.id, slot).expect(409);

    expect(codeOf(again.body)).toBe('BOOKING_STATUS_CONFLICT');
  });
});

describe('enquiries and appointments', () => {
  it('logs a family from a call with only a name, and keeps a visit and a tasting', async () => {
    const booking = await logEnquiry(venue.id, { phone: '', guests: null, source: 'CHAT' });

    expect(booking).toMatchObject({ status: 'ENQUIRY', phone: null, slot: null });

    const visit = await send('post', path(venue.id, `/bookings/${booking.id}/appointments`), {
      kind: 'VISIT',
      at: '2027-02-01T05:15:00.000Z',
      note: 'With the groom’s father',
    }).expect(200);
    const withVisit = bookingSchema.parse(visit.body);
    const appointmentId = withVisit.appointments[0]?.id ?? '';

    await send('patch', path(venue.id, `/bookings/${booking.id}/appointments/${appointmentId}`), {
      done: true,
    }).expect(200);

    expect((await bookingOf(booking.id)).appointments[0]?.doneAt).not.toBeNull();
  });

  it('stores a number as E.164, and refuses one Mela can’t text', async () => {
    const booking = await logEnquiry(venue.id, { phone: '981-234 5678' });

    expect(booking.phone).toBe('+9779812345678');

    const landline = await send(
      'post',
      path(venue.id, '/bookings'),
      enquiry({ phone: '014412345' }),
    ).expect(422);

    expect(codeOf(landline.body)).toBe('PHONE_NOT_TEXTABLE');
  });
});

describe('the calendar', () => {
  it('lays out a BS month, every hall and shift a day, with what holds each', async () => {
    // 9 Mangsir 2083 is 25 November 2026; the clock sits before it so the hold is allowed.
    vi.spyOn(app.get(Clock), 'now').mockReturnValue(new Date('2026-11-18T06:00:00Z'));
    const slot = { hallId: venue.grand, shiftId: venue.evening, date: '2026-11-25' };
    const booking = await logEnquiry(venue.id, { slot, then: 'HOLD' });

    const calendar = calendarSchema.parse(
      (await read(path(venue.id, '/calendar?year=2083&month=8')).expect(200)).body,
    );
    const day = calendar.days.find(({ date }) => date === '2026-11-25');

    expect(calendar.days).toHaveLength(29);
    expect(day?.day).toBe(9);
    expect(day?.slots).toHaveLength(9);
    expect(
      day?.slots.find((s) => s.hallId === venue.grand && s.shiftId === venue.evening),
    ).toMatchObject({ state: 'HELD', bookingId: booking.id });
    expect(
      day?.slots.find((s) => s.hallId === venue.hallA && s.shiftId === venue.evening),
    ).toMatchObject({ state: 'BLOCKED', bookingId: booking.id });
    expect(
      day?.slots.find((s) => s.hallId === venue.hallA && s.shiftId === venue.morning)?.state,
    ).toBe('FREE');
  });
});
