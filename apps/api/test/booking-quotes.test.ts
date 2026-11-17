import { bookingSchema, publicQuoteSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk, RUPEES, VAT_BP } from './support/venue-quotes.js';

/**
 * A booking's quote (doc 22, P1e; decisions 699 to 703). Money, so tested at the edge: the server
 * prices from the venue's own card with the VAT inside one total, a quote is for its slot and is
 * replaced when the hold moves, and a quote of one venue reaches nothing of another.
 * `booking-quote-acceptance.test.ts` has the family's side.
 */
let app: INestApplication<App>;
let owner: Account;
let venue: Venue;
let sms: FakeSms;

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const quotes = new QuoteDesk({ app: () => app, venue: () => venue, desk });
const { path, send, codeOf, freshDate, logEnquiry } = desk;
const { quoteBody, quoteOf, family, heldBooking, newMobile } = quotes;

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  owner = await createAccount(app);
  venue = await desk.createVenue(owner);
  await quotes.setUpCard();
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await app.close();
});

describe('a quote', () => {
  it('is priced from the card, with one all-in total, the VAT inside it, and the terms’ advance', async () => {
    const quote = (await quoteOf((await heldBooking()).id)).quote;
    const total = (300 * 2_000 + 35_000 + 300 * 150) * RUPEES;

    expect(
      quote?.lines.map(({ kind, quantity, amountMinor }) => [kind, quantity, amountMinor]),
    ).toEqual([
      ['PLATES', 300, 300 * 2_000 * RUPEES],
      ['ADD_ON', 1, 35_000 * RUPEES],
      ['ADD_ON', 300, 300 * 150 * RUPEES],
    ]);
    expect(quote).toMatchObject({
      totalMinor: total,
      vatMinor: Math.round((total * VAT_BP) / (10_000 + VAT_BP)),
      vatRateBp: VAT_BP,
      advanceMinor: Math.ceil(total * 0.3),
      currency: 'NPR',
      hallIncluded: true,
      acceptedAt: null,
    });
    expect(quote?.link).toMatch(/\/ne\/q\/[0-9a-f-]{36}#[\w-]{16}$/);
  });

  it('charges the minimum plates, and replaces the open quote with a new one', async () => {
    const booking = await heldBooking();
    const first = (await quoteOf(booking.id, { plates: 100 })).quote;
    const second = (await quoteOf(booking.id, { plates: 400, discountMinor: 5_000 * RUPEES }))
      .quote;

    expect(first?.plates).toBe(250);
    expect(second?.id).not.toBe(first?.id);
    expect(second?.lines.at(-1)).toMatchObject({ kind: 'DISCOUNT', amountMinor: -5_000 * RUPEES });

    const old = await family({ ...booking, quote: first ?? null })
      .call('get')
      .expect(200);

    expect(publicQuoteSchema.parse(old.body).status).toBe('REPLACED');
  });

  it('is only for a held hall, from this venue’s own card', async () => {
    const enquiry = await logEnquiry(venue.id);

    expect(
      codeOf(
        (
          await send('post', path(venue.id, `/bookings/${enquiry.id}/quote`), quoteBody()).expect(
            409,
          )
        ).body,
      ),
    ).toBe('BOOKING_STATUS_CONFLICT');

    const booking = await heldBooking();
    const foreign = await send(
      'post',
      path(venue.id, `/bookings/${booking.id}/quote`),
      quoteBody({ packageId: '01900000-0000-7000-8000-000000000000' }),
    ).expect(422);

    expect(codeOf(foreign.body)).toBe('QUOTE_ITEM_NOT_FOUND');
  });

  it('texts the family the link, in Nepali first', async () => {
    const phone = newMobile();
    const booking = await quoteOf((await heldBooking(phone)).id);

    sms.reset();
    const texted = bookingSchema.parse(
      (await send('post', path(venue.id, `/bookings/${booking.id}/quote/text`)).expect(200)).body,
    );

    expect(texted.quote?.textedAt).not.toBeNull();
    expect(sms.sent).toHaveLength(1);
    expect(sms.sent[0]?.to).toBe(`+977${phone}`);
    expect(sms.sent[0]?.text).toContain(booking.quote?.link);
  });
});

describe('a quote and its slot', () => {
  it('is replaced when the hold moves, and keeps the hold where it is once accepted', async () => {
    const phone = newMobile();
    const booking = await quoteOf((await heldBooking(phone)).id);
    const elsewhere = { hallId: venue.hallB, shiftId: venue.evening, date: freshDate() };

    await desk.hold(venue.id, booking.id, elsewhere).expect(200);

    const moved = family(booking);

    expect(publicQuoteSchema.parse((await moved.call('get').expect(200)).body).status).toBe(
      'REPLACED',
    );

    const requoted = await quoteOf(booking.id);
    const { call } = family(requoted);

    await call('post', '/code').expect(200);
    await call('post', '/accept', { code: sms.codeFor(phone) ?? '' }).expect(200);

    const refused = await desk
      .hold(venue.id, booking.id, { ...elsewhere, date: freshDate() })
      .expect(409);

    expect(codeOf(refused.body)).toBe('QUOTE_ALREADY_ACCEPTED');
    // Holding the same slot again, to renew it, is still allowed.
    await desk.hold(venue.id, booking.id, elsewhere).expect(200);
  });
});

describe('tenancy', () => {
  it('lets no other venue quote, text or read our booking’s quote', async () => {
    const booking = await quoteOf((await heldBooking()).id);
    const rivalOwner = await createAccount(app);
    const rival = await desk.createVenue(rivalOwner);

    await send(
      'post',
      path(rival.id, `/bookings/${booking.id}/quote`),
      quoteBody(),
      rivalOwner,
    ).expect(404);
    await send(
      'post',
      path(rival.id, `/bookings/${booking.id}/quote/text`),
      undefined,
      rivalOwner,
    ).expect(404);
  });
});

describe('a quote on a saait price card', () => {
  it('is refused for a day in a BS year with no saait list, rather than guess', async () => {
    await send('post', path(venue.id, '/peak-prices'), {
      name: 'Saait dates',
      appliesTo: 'SAAIT_DATES',
      months: [],
      upliftBp: 2_500,
      minimumPlates: null,
    }).expect(201);

    // 1 Baisakh 2084 is 14 April 2027: the year has no saait list.
    const booking = await logEnquiry(venue.id, {
      slot: { hallId: venue.hallB, shiftId: venue.morning, date: '2027-04-20' },
      then: 'HOLD',
    });
    const refused = await send(
      'post',
      path(venue.id, `/bookings/${booking.id}/quote`),
      quoteBody(),
    ).expect(422);

    expect(codeOf(refused.body)).toBe('SAAIT_DATES_UNKNOWN');
  });
});
