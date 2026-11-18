import { bookingDetailsInputSchema, publicQuoteSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import { BookingConfirmations, PaidSoFar } from '../src/modules/bookings/index.js';

import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * The family's side of a quote (doc 22, P1e; decisions 701 to 703): accepting needs the code texted
 * to the booking's own number, by the phone proof's rules, and leaves the booking held with the
 * quote and the terms copied; the booking is confirmed only once what is paid covers the advance.
 */
let app: INestApplication<App>;
let owner: Account;
let venue: Venue;
let sms: FakeSms;

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const quotes = new QuoteDesk({ app: () => app, venue: () => venue, desk });
const { path, send, codeOf } = desk;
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

describe('the family’s acceptance', () => {
  it('needs the code texted to the booking’s number, and leaves the booking held with the quote copied', async () => {
    const phone = newMobile();
    const booking = await quoteOf((await heldBooking(phone)).id);
    const { call } = family(booking);

    const open = publicQuoteSchema.parse((await call('get').expect(200)).body);

    expect(open).toMatchObject({
      status: 'OPEN',
      phoneEnding: phone.slice(-3),
      familyName: booking.familyName,
    });

    await call('post', '/code').expect(200);

    const code = sms.codeFor(phone) ?? '';
    const accepted = publicQuoteSchema.parse(
      (await call('post', '/accept', { code }).expect(200)).body,
    );

    expect(accepted.status).toBe('ACCEPTED');

    const after = await desk.bookingOf(booking.id);

    expect(after).toMatchObject({
      status: 'HELD',
      totalMinor: booking.quote?.totalMinor,
      advanceMinor: booking.quote?.advanceMinor,
    });
    expect(after.phoneVerifiedAt).not.toBeNull();
    expect(after.quote?.acceptedAt).not.toBeNull();

    // An accepted quote stands: it can't be replaced.
    const again = await send(
      'post',
      path(venue.id, `/bookings/${booking.id}/quote`),
      quoteBody(),
    ).expect(409);

    expect(codeOf(again.body)).toBe('QUOTE_ALREADY_ACCEPTED');
  });

  it('counts every wrong code, and refuses the right one after five', async () => {
    const phone = newMobile();
    const booking = await quoteOf((await heldBooking(phone)).id);
    const { call } = family(booking);

    await call('post', '/code').expect(200);

    const code = sms.codeFor(phone) ?? '';
    const wrong = code === '000000' ? '111111' : '000000';

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(codeOf((await call('post', '/accept', { code: wrong }).expect(422)).body)).toBe(
        'QUOTE_CODE_NOT_VALID',
      );
    }

    await call('post', '/accept', { code }).expect(422);
    expect((await desk.bookingOf(booking.id)).quote?.acceptedAt).toBeNull();
  });

  it('refuses a code a minute after the last, and to a booking with no number', async () => {
    const phone = newMobile();
    const { call } = family(await quoteOf((await heldBooking(phone)).id));

    await call('post', '/code').expect(200);
    expect(codeOf((await call('post', '/code').expect(429)).body)).toBe('QUOTE_CODE_LIMIT');

    const noPhone = await quoteOf((await heldBooking('')).id);

    expect(codeOf((await family(noPhone).call('post', '/code').expect(409)).body)).toBe(
      'QUOTE_NO_PHONE',
    );
  });

  it('opens nothing with a wrong token, or another quote’s', async () => {
    const first = family(await quoteOf((await heldBooking()).id));
    const second = family(await quoteOf((await heldBooking()).id));

    await request(app.getHttpServer())
      .get(`/v1/booking-quotes/${first.id}`)
      .set('x-quote-token', second.token)
      .expect(404);
    await request(app.getHttpServer()).get(`/v1/booking-quotes/${first.id}`).expect(404);
  });

  it('confirms at once when what is already paid covers the advance', async () => {
    const phone = newMobile();
    const booking = await quoteOf((await heldBooking(phone)).id);
    const { call } = family(booking);

    vi.spyOn(app.get(PaidSoFar), 'paidFor').mockResolvedValue(booking.quote?.advanceMinor ?? 0);
    await call('post', '/code').expect(200);
    await call('post', '/accept', { code: sms.codeFor(phone) ?? '' }).expect(200);

    expect((await desk.bookingOf(booking.id)).status).toBe('CONFIRMED');
  });
});

describe('confirming (for P1f)', () => {
  it('confirms a held booking with an accepted quote only once the advance is covered', async () => {
    const phone = newMobile();
    const booking = await quoteOf((await heldBooking(phone)).id);
    const advance = booking.quote?.advanceMinor ?? 0;
    const confirm = (paid: number) =>
      quotes.asVenue(() =>
        app
          .get(TenantPrismaService)
          .client.$transaction((transaction) =>
            app.get(BookingConfirmations).confirmIfAdvanceCovered(transaction, booking.id, paid),
          ),
      );

    // No accepted quote yet: nothing to confirm against, whatever is paid.
    expect(await confirm(advance)).toBe(false);

    const { call } = family(booking);

    await call('post', '/code').expect(200);
    await call('post', '/accept', { code: sms.codeFor(phone) ?? '' }).expect(200);

    expect(await confirm(advance - 1)).toBe(false);
    expect((await desk.bookingOf(booking.id)).status).toBe('HELD');
    expect(await confirm(advance)).toBe(true);
    expect(await desk.bookingOf(booking.id)).toMatchObject({
      status: 'CONFIRMED',
      heldUntil: null,
    });
    // Repeating it changes nothing.
    expect(await confirm(advance * 2)).toBe(false);
  });
});

describe('accepting, around the edges', () => {
  it('answers a second accept with the accepted quote', async () => {
    const phone = newMobile();
    const { call } = family(await quoteOf((await heldBooking(phone)).id));

    await call('post', '/code').expect(200);

    const code = sms.codeFor(phone) ?? '';

    await call('post', '/accept', { code }).expect(200);

    const again = await call('post', '/accept', { code }).expect(200);

    expect(publicQuoteSchema.parse(again.body).status).toBe('ACCEPTED');
  });

  it('refuses a hold past its time, even before the sweep reaches it', async () => {
    const phone = newMobile();
    const booking = await quoteOf((await heldBooking(phone)).id);
    const { call } = family(booking);

    await call('post', '/code').expect(200);
    // The hold's time passed a minute ago, and no sweep has run since.
    await app.get(PrismaService).booking.update({
      where: { id: booking.id },
      data: { heldUntil: new Date(Date.now() - 60_000) },
    });

    const refused = await call('post', '/accept', { code: sms.codeFor(phone) ?? '' }).expect(409);

    expect(codeOf(refused.body)).toBe('QUOTE_NOT_OPEN');
  });

  it('forgets the proved number when the venue changes it', async () => {
    const phone = newMobile();
    const booking = await quoteOf((await heldBooking(phone)).id);
    const { call } = family(booking);

    await call('post', '/code').expect(200);
    await call('post', '/accept', { code: sms.codeFor(phone) ?? '' }).expect(200);
    expect((await desk.bookingOf(booking.id)).phoneVerifiedAt).not.toBeNull();

    const details = bookingDetailsInputSchema.parse({
      familyName: booking.familyName,
      phone: newMobile(),
      country: 'NP',
      occasion: booking.occasion,
      guests: booking.guests,
      notes: '',
    });

    await send('patch', path(venue.id, `/bookings/${booking.id}`), details).expect(200);
    expect((await desk.bookingOf(booking.id)).phoneVerifiedAt).toBeNull();
  });
});

// Decision 736: a family who agrees in person, with no number Mela can text or while SMS is off.
describe('accepting in person, recorded by the venue', () => {
  const acceptInPerson = (bookingId: string) =>
    send('post', path(venue.id, `/bookings/${bookingId}/quote/accept-in-person`));

  it('copies the quote onto the booking with no code, and names who recorded it', async () => {
    const booking = await quoteOf((await heldBooking(newMobile())).id);
    const sent = sms.sent.length;

    await acceptInPerson(booking.id).expect(200);

    const after = await desk.bookingOf(booking.id);

    expect(after).toMatchObject({
      status: 'HELD',
      totalMinor: booking.quote?.totalMinor,
      advanceMinor: booking.quote?.advanceMinor,
      phoneVerifiedAt: null,
    });
    expect(after.quote).toMatchObject({ acceptedInPerson: true });
    expect(after.quote?.acceptedAt).not.toBeNull();
    // Nothing was texted to accept it.
    expect(sms.sent).toHaveLength(sent);

    const entry = await app.get(PrismaService).auditLog.findFirstOrThrow({
      where: { targetId: booking.id, action: 'BOOKING_CHANGED' },
      orderBy: { createdAt: 'desc' },
    });

    expect(entry).toMatchObject({ actorEmail: owner.email, after: { change: 'acceptedInPerson' } });
  });

  it('confirms at once when what is already paid covers the advance', async () => {
    const booking = await quoteOf((await heldBooking(newMobile())).id);

    vi.spyOn(app.get(PaidSoFar), 'paidFor').mockResolvedValue(booking.quote?.advanceMinor ?? 0);
    await acceptInPerson(booking.id).expect(200);

    expect((await desk.bookingOf(booking.id)).status).toBe('CONFIRMED');
  });

  it('refuses a hold past its time, and a quote already accepted', async () => {
    const lapsed = await quoteOf((await heldBooking(newMobile())).id);

    await app.get(PrismaService).booking.update({
      where: { id: lapsed.id },
      data: { heldUntil: new Date(Date.now() - 60_000) },
    });
    expect(codeOf((await acceptInPerson(lapsed.id).expect(409)).body)).toBe('QUOTE_NOT_OPEN');

    const accepted = await quoteOf((await heldBooking(newMobile())).id);

    await acceptInPerson(accepted.id).expect(200);
    expect(codeOf((await acceptInPerson(accepted.id).expect(409)).body)).toBe('QUOTE_NOT_OPEN');
  });
});
