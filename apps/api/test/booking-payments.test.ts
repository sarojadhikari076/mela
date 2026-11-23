import { randomUUID } from 'node:crypto';

import { bookingListSchema, bookingMoneySchema, type BookingPaymentView } from '@mela/contracts';
import { nepaliFiscalYear } from '@mela/i18n';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { addMember, createAccount, type Account } from './support/accounts.js';
import { MoneyDesk, rupees } from './support/booking-money.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * A booking's money (doc 22, P1f; decisions 722 to 726). A payment is recorded, and gets its
 * receipt only once a cashier says the money has been seen; the receipt is numbered on the venue's
 * own series, texted to the family, and voided with a reason, never deleted. The advance covered
 * confirms the booking in the same transaction. None of it touches Mela's ledger.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let sms: FakeSms;
let owner: Account;
let venue: Venue;

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const cash = new MoneyDesk(desk, () => venue);
const { heldBooking, moneyOf, schedule, record, recorded, confirm } = cash;

const quotes = new QuoteDesk({ app: () => app, venue: () => venue, desk });

/** The family accepts the booking's current quote with the code texted to its number. */
async function accept(bookingId: string) {
  const booking = await desk.bookingOf(bookingId);
  const { call } = quotes.family(booking);

  await call('post', '/code').expect(200);
  await call('post', '/accept', { code: sms.codeFor(booking.phone?.slice(4) ?? '') ?? '' }).expect(
    200,
  );

  return desk.bookingOf(bookingId);
}

/** A held booking with a quote the family has accepted, so its advance is fixed (P1e). */
async function quotedBooking() {
  const booking = await quotes.heldBooking();

  await quotes.quoteOf(booking.id);

  return accept(booking.id);
}

const receiptNumber = (number: number) =>
  `${nepaliFiscalYear(new Date())}-${String(number).padStart(4, '0')}`;

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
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

describe('the schedule', () => {
  it('takes the advance from the terms and the balance a week before, shared by payers', async () => {
    const booking = await heldBooking();
    const response = await schedule(booking.id, {
      payers: [
        { name: 'Bride’s father', shareBp: 6_000 },
        { name: 'Bride’s uncle', shareBp: 4_000 },
      ],
    }).expect(200);
    const money = bookingMoneySchema.parse(response.body);

    expect(money.totalMinor).toBe(rupees(1_000_000));
    expect(
      money.instalments.map(({ stage, payer, amountMinor }) => [stage, payer, amountMinor]),
    ).toEqual([
      ['ADVANCE', 'Bride’s father', rupees(180_000)],
      ['ADVANCE', 'Bride’s uncle', rupees(120_000)],
      ['BALANCE', 'Bride’s father', rupees(420_000)],
      ['BALANCE', 'Bride’s uncle', rupees(280_000)],
    ]);
    expect(money.dueMinor).toBe(rupees(1_000_000));
  });

  it('refuses shares that don’t make the whole, and a booking with no hall held', async () => {
    const booking = await heldBooking();
    const enquiry = await desk.logEnquiry(venue.id);

    await schedule(booking.id, { payers: [{ name: 'A', shareBp: 5_000 }] }).expect(422);
    expect(desk.codeOf((await schedule(enquiry.id).expect(409)).body)).toBe(
      'BOOKING_STATUS_CONFLICT',
    );
  });
});

describe('recording a payment', () => {
  it('records it with no receipt until the money is seen', async () => {
    const booking = await heldBooking();

    await schedule(booking.id).expect(200);

    const payment = await recorded(booking.id, { method: 'QR', reference: 'FP-889120' });
    const money = await moneyOf(booking.id);

    expect(payment).toMatchObject({ status: 'RECORDED', method: 'QR', receipt: null });
    expect(money).toMatchObject({ paidMinor: 0, waitingMinor: rupees(100_000) });
    expect(sms.sent).toEqual([]);
  });

  it('records a payment once, however often the same tap is retried', async () => {
    const booking = await heldBooking();
    const key = '00000000-0000-4000-8000-00000000f001';

    await Promise.all([record(booking.id, { key }), record(booking.id, { key })]);
    await record(booking.id, { key }).expect(201);

    expect((await moneyOf(booking.id)).payments).toHaveLength(1);
  });

  it('refuses a key spent on another amount, method or payer, and keeps the first payment (decision 1057)', async () => {
    const booking = await heldBooking();
    const key = randomUUID();

    await record(booking.id, { key, amountMinor: rupees(5_000) }).expect(201);

    // The amount was edited after a send the phone lost the answer to: not the first payment.
    for (const other of [
      { amountMinor: rupees(6_000) },
      { amountMinor: rupees(5_000), method: 'QR' as const },
      { amountMinor: rupees(5_000), payer: 'Hari Thapa' },
    ]) {
      expect(desk.codeOf((await record(booking.id, { key, ...other }).expect(409)).body)).toBe(
        'REQUEST_KEY_REUSED',
      );
    }

    const { payments } = await moneyOf(booking.id);

    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({ amountMinor: rupees(5_000), method: 'CASH' });
  });

  it('is refused for an enquiry with no hall held', async () => {
    const enquiry = await desk.logEnquiry(venue.id);

    expect(desk.codeOf((await record(enquiry.id).expect(409)).body)).toBe(
      'BOOKING_STATUS_CONFLICT',
    );
  });

  it('is refused on a hold past its time, before the sweep has reached it (decision 1056)', async () => {
    const booking = await heldBooking();

    await schedule(booking.id).expect(200);
    await app.get(PrismaService).booking.update({
      where: { id: booking.id },
      data: { heldUntil: new Date(Date.now() - 60_000) },
    });

    expect(desk.codeOf((await record(booking.id).expect(409)).body)).toBe('HOLD_LAPSED');
    expect((await moneyOf(booking.id)).payments).toEqual([]);
  });
});

describe('the money seen', () => {
  it('issues a numbered receipt, texts the family its link, and counts the money', async () => {
    const booking = await heldBooking();

    await schedule(booking.id).expect(200);

    const payment = await recorded(booking.id);
    const money = bookingMoneySchema.parse(
      (await confirm(booking.id, payment.id).expect(200)).body,
    );
    const [confirmed] = money.payments;

    expect(confirmed).toMatchObject({
      status: 'CONFIRMED',
      venueBillNumber: '1042',
      receipt: { voided: false },
    });
    expect(confirmed?.receipt?.link).toMatch(/\/receipts\/[\w-]+#[\w-]{16,}$/);
    expect(confirmed?.receipt?.number).toMatch(/^\d{4}\/\d{2}-\d{4}$/);
    expect(money).toMatchObject({ paidMinor: rupees(100_000), waitingMinor: 0 });
    expect(sms.sent).toHaveLength(1);
    expect(sms.sent[0]?.text).toContain(confirmed?.receipt?.link ?? 'no link');
  });

  it('numbers receipts on the venue’s own series, without gaps, when many are seen at once', async () => {
    const other = await desk.createVenue(await createAccount(app));
    const before = await prisma.receipt.count({ where: { organizationId: venue.id } });
    const booking = await heldBooking();
    const payments: BookingPaymentView[] = [];

    // Recorded one by one, so each is known; it is seeing them that happens at once.
    for (let count = 0; count < 5; count += 1) {
      payments.push(await recorded(booking.id));
    }

    await Promise.all(payments.map(({ id }) => confirm(booking.id, id).expect(200)));

    const numbers = (await moneyOf(booking.id)).payments.map(({ receipt }) => receipt?.number);

    expect(numbers.toSorted((a = '', b = '') => a.localeCompare(b))).toEqual(
      Array.from({ length: 5 }, (_, index) => receiptNumber(before + index + 1)),
    );
    expect(await prisma.receipt.count({ where: { organizationId: other.id } })).toBe(0);
  });

  it('confirms the booking once the accepted quote’s advance is covered by money seen', async () => {
    const booking = await quotedBooking();
    const advance = booking.advanceMinor ?? 0;

    await recorded(booking.id, { amountMinor: advance - rupees(1_000), seen: true });
    await recorded(booking.id, { amountMinor: rupees(1_000) });
    expect((await desk.bookingOf(booking.id)).status).toBe('HELD');

    await recorded(booking.id, { amountMinor: rupees(1_000), seen: true });
    expect((await desk.bookingOf(booking.id)).status).toBe('CONFIRMED');
  });

  it('confirms the booking when the family accepts, if the advance was already seen', async () => {
    const booking = await quotes.heldBooking();

    await quotes.quoteOf(booking.id);
    await recorded(booking.id, { amountMinor: rupees(300_000), seen: true });
    expect((await desk.bookingOf(booking.id)).status).toBe('HELD');

    expect((await accept(booking.id)).status).toBe('CONFIRMED');
  });

  it('lists what is still due: the agreed total less the money seen, not money only recorded', async () => {
    const booking = await quotedBooking();
    const total = booking.totalMinor ?? 0;
    const rowOf = async () =>
      bookingListSchema
        .parse(
          (
            await desk
              .read(desk.path(venue.id, `/bookings?q=${encodeURIComponent(booking.familyName)}`))
              .expect(200)
          ).body,
        )
        .items.find(({ id }) => id === booking.id);

    expect(await rowOf()).toMatchObject({ totalMinor: total, dueMinor: total });

    await recorded(booking.id, { amountMinor: rupees(50_000), seen: true });
    await recorded(booking.id, { amountMinor: rupees(20_000) });

    expect(await rowOf()).toMatchObject({ totalMinor: total, dueMinor: total - rupees(50_000) });
  });

  it('never writes to Mela’s ledger: the venue holds this money, not Mela', async () => {
    const booking = await heldBooking();

    await recorded(booking.id, { seen: true });

    expect(await prisma.ledgerEntry.count({ where: { organizationId: venue.id } })).toBe(0);
  });
});

describe('voiding', () => {
  it('voids a payment and its receipt with a reason, and never deletes either', async () => {
    const booking = await heldBooking();
    const payment = await recorded(booking.id, { seen: true });
    const money = bookingMoneySchema.parse(
      (await cash.void(booking.id, payment.id).expect(200)).body,
    );

    expect(money.payments[0]).toMatchObject({
      status: 'VOIDED',
      voidReason: 'Entered twice by mistake',
      receipt: { voided: true },
    });
    expect(money.paidMinor).toBe(0);
    expect(desk.codeOf((await cash.void(booking.id, payment.id).expect(409)).body)).toBe(
      'PAYMENT_STATUS_CONFLICT',
    );
    await cash.void(booking.id, payment.id, 'no').expect(422);
    await expect(prisma.bookingPayment.delete({ where: { id: payment.id } })).rejects.toThrow(
      /never deleted/,
    );
    await expect(
      prisma.receipt.updateMany({ where: { paymentId: payment.id }, data: { amountMinor: 1 } }),
    ).rejects.toThrow(/append-only/);
  });
});

describe('what the database holds a payment to', () => {
  it('never changes a payment’s money, and never moves one back', async () => {
    const booking = await heldBooking();
    const seen = await recorded(booking.id, { seen: true });

    await expect(
      prisma.bookingPayment.update({ where: { id: seen.id }, data: { amountMinor: 1 } }),
    ).rejects.toThrow(/never changes/);
    await cash.void(booking.id, seen.id).expect(200);
    await expect(
      prisma.bookingPayment.update({
        where: { id: seen.id },
        data: { status: 'RECORDED', voidedAt: null, voidedByName: null, voidReason: null },
      }),
    ).rejects.toThrow(/moves only/);
  });
});

describe('who may take money', () => {
  it('lets finance take payments, and an event manager only read them', async () => {
    const booking = await heldBooking();
    const finance = await createAccount(app);
    const manager = await createAccount(app);
    const door = await createAccount(app);

    await addMember(app, venue.id, finance, 'finance');
    await addMember(app, venue.id, manager, 'event_manager');
    await addMember(app, venue.id, door, 'door_staff');

    const payment = bookingMoneySchema.parse(
      (await record(booking.id, { seen: true }, finance).expect(201)).body,
    ).payments[0];

    expect(payment?.receivedByName).toBe('Test Organiser');
    await moneyOf(booking.id, manager);
    await record(booking.id, {}, manager).expect(403);
    await desk.read(cash.money(booking.id, '/money'), door).expect(403);
  });

  it('shows another venue nothing of this one’s money', async () => {
    const booking = await heldBooking();
    const stranger = await createAccount(app);
    const theirs = await desk.createVenue(stranger);

    const payment = {
      key: randomUUID(),
      amountMinor: rupees(1_000),
      method: 'CASH',
      payer: 'Someone',
      reference: null,
      venueBillNumber: null,
      seen: true,
    };

    await desk.read(desk.path(theirs.id, `/bookings/${booking.id}/money`), stranger).expect(404);
    await desk
      .send('post', desk.path(theirs.id, `/bookings/${booking.id}/payments`), payment, stranger)
      .expect(404);
    expect((await moneyOf(booking.id)).payments).toEqual([]);
  });
});
