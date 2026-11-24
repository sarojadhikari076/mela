import { moneyDueSchema, publicReceiptSchema, takingsSchema } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import type { INestApplication } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { BookingMoneyReads } from '../src/modules/bookings/application/booking-money-reads.service.js';
import {
  WAITLIST_FREED_TOPIC,
  WaitlistTexts,
} from '../src/modules/bookings/application/waitlist-notices.js';
import { PaidSoFar, PaymentReminders } from '../src/modules/bookings/index.js';
import { InstalmentsRepository } from '../src/modules/bookings/infrastructure/instalments.repository.js';

import { addMember, createAccount, type Account } from './support/accounts.js';
import { MoneyDesk, rupees } from './support/booking-money.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';

/**
 * What a venue reads of its money (doc 22, P1f; decisions 724 to 726): takings by cashier, money
 * due by a day across its bookings, the receipt a family opens from its link, and the reminders a
 * worker job texts before an instalment falls due, once each.
 *
 * Its own database, because the reminders look across every venue.
 */
let app: INestApplication<App>;
let dropDatabase: () => Promise<void>;
let sms: FakeSms;
let owner: Account;
let venue: Venue;

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const cash = new MoneyDesk(desk, () => venue);
const { heldBooking, moneyOf, schedule, recorded, confirm } = cash;

/** A day in Nepal, `days` from today. */
function nepalDay(days = 0): string {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu' }).format(new Date());

  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('booking_money');
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  await assertOwnDatabase(app, 'booking_money');
  owner = await createAccount(app);
  venue = await desk.createVenue(owner);
});

beforeEach(() => {
  sms.reset();
});

afterAll(async () => {
  await app.close();
  await dropDatabase();
});

describe('takings', () => {
  it('adds up each cashier’s money by method, with what is waiting and voided apart', async () => {
    const booking = await heldBooking();
    const finance = await createAccount(app);

    await addMember(app, venue.id, finance, 'finance');
    await recorded(booking.id, { amountMinor: rupees(50_000), seen: true });
    await cash
      .record(booking.id, { method: 'QR', amountMinor: rupees(25_000), seen: true }, finance)
      .expect(201);
    await recorded(booking.id, { method: 'QR', amountMinor: rupees(5_000) });
    await cash.void(booking.id, (await recorded(booking.id, { seen: true })).id).expect(200);

    const url = desk.path(venue.id, `/takings?from=${nepalDay()}&to=${nepalDay()}`);
    const takings = takingsSchema.parse((await desk.read(url).expect(200)).body);

    expect(takings.total).toMatchObject({
      confirmedMinor: rupees(75_000),
      waitingMinor: rupees(5_000),
      voidedMinor: rupees(100_000),
    });
    expect(takings.cashiers).toHaveLength(2);
    expect(takings.total.byMethod).toMatchObject({ CASH: rupees(50_000), QR: rupees(25_000) });
  });
});

describe('money due', () => {
  it('lists what each booking owes by a day, with what is overdue', async () => {
    const booking = await heldBooking();

    await schedule(booking.id, {
      between: [{ dueOn: nepalDay(3), shareBp: 2_000 }],
    }).expect(200);
    await recorded(booking.id, { amountMinor: rupees(100_000), seen: true });

    const url = desk.path(venue.id, `/money-due?by=${nepalDay(5)}`);
    const due = moneyDueSchema.parse((await desk.read(url).expect(200)).body);
    const row = due.bookings.find(({ bookingId }) => bookingId === booking.id);

    // The advance of Rs 3 lakh less the 1 lakh paid, and the instalment of Rs 2 lakh.
    expect(row).toMatchObject({ dueByMinor: rupees(400_000), nextDueOn: nepalDay() });
  });

  /*
   * Only bookings that still owe are read (decision 1078): one paid in full is left in the
   * database, however long ago its instalments fell due, so years of settled weddings don't come
   * back with every money-due page, forward book and morning push.
   */
  it('reads no booking that is paid in full, however long ago its instalments fell due', async () => {
    const owing = await heldBooking();
    const settled = await heldBooking();

    // Day 10, past the reminders' three days, so neither family is texted by the tests below.
    for (const { id } of [owing, settled]) {
      await schedule(id, { between: [{ dueOn: nepalDay(10), shareBp: 2_000 }] }).expect(200);
    }

    await recorded(settled.id, { amountMinor: rupees(1_000_000), seen: true });

    const read = await asVenue(() => app.get(InstalmentsRepository).owingBy(nepalDay(30)));
    const ids = read.map(({ bookingId }) => bookingId);

    expect(ids).toContain(owing.id);
    expect(ids).not.toContain(settled.id);
    // Each comes with its whole schedule, as payments go against all of it: the advance, the
    // instalment on day 10 and the balance.
    expect(read.find(({ bookingId }) => bookingId === owing.id)?.instalments).toHaveLength(3);
  });
});

describe('the family’s receipt', () => {
  it('opens from its link in Nepali, and from nowhere else', async () => {
    const booking = await heldBooking();
    const payment = await recorded(booking.id, { amountMinor: rupees(125_350), seen: true });
    const link = payment.receipt?.link ?? '';
    const [, id, token] = /\/receipts\/([\w-]+)#([\w-]+)$/.exec(link) ?? [];
    const open = (asked: string, key: string) =>
      request(app.getHttpServer())
        .get(`/v1/receipts/${asked}?language=ne`)
        .set('x-receipt-token', key);

    const receipt = publicReceiptSchema.parse((await open(id ?? '', token ?? '').expect(200)).body);

    expect(receipt).toMatchObject({
      title: 'रसिद',
      venueName: 'Utsav Party Palace',
      amountInWords: 'एक लाख पच्चीस हजार तीन सय पचास रुपैयाँ मात्र',
      voided: null,
    });
    await open(id ?? '', 'forged-token-0000').expect(404);

    await cash.void(booking.id, payment.id).expect(200);
    expect(
      publicReceiptSchema.parse((await open(id ?? '', token ?? '').expect(200)).body).voided,
    ).toBe('रद्द: Entered twice by mistake');
  });
});

describe('reminders', () => {
  /** Midday in Nepal today, so the sweep runs whatever time the suite does (decision 738). */
  const middayInNepal = () => new Date(`${dateInNepal(new Date())}T12:00:00+05:45`);

  beforeEach(() => {
    vi.spyOn(app.get(Clock), 'now').mockImplementation(middayInNepal);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends nothing at night in Nepal, and what it held back on the first sweep after 09:00', async () => {
    const reminders = app.get(PaymentReminders);

    await reminders.sendDue();

    const owing = await heldBooking();

    await schedule(owing.id, { between: [{ dueOn: nepalDay(3), shareBp: 2_000 }] }).expect(200);
    sms.reset();

    vi.spyOn(app.get(Clock), 'now').mockReturnValue(
      new Date(`${dateInNepal(new Date())}T23:30:00+05:45`),
    );
    await reminders.sendDue();
    expect(sms.sent).toEqual([]);

    vi.spyOn(app.get(Clock), 'now').mockReturnValue(
      new Date(`${dateInNepal(new Date())}T09:05:00+05:45`),
    );
    await reminders.sendDue();
    expect(sms.sent).toHaveLength(1);
  });

  it('texts the family three days before an instalment is due, once, and not once paid', async () => {
    const reminders = app.get(PaymentReminders);

    // Whatever the tests above left due is reminded first, so only these two bookings remain.
    await reminders.sendDue();
    sms.reset();

    const owing = await heldBooking();
    const paid = await heldBooking();

    for (const { id } of [owing, paid]) {
      await schedule(id, { between: [{ dueOn: nepalDay(3), shareBp: 2_000 }] }).expect(200);
    }
    await recorded(paid.id, { amountMinor: rupees(500_000), seen: true });
    sms.reset();

    await reminders.sendDue();
    await reminders.sendDue();

    expect(sms.sent).toHaveLength(1);
    expect(sms.sent[0]?.text).toMatch(/Utsav Party Palace/);
    expect((await moneyOf(owing.id)).instalments.some(({ dueOn }) => dueOn === nepalDay(3))).toBe(
      true,
    );
  });

  it('is skipped, sending nothing, for a family with no number', async () => {
    const booking = await desk.logEnquiry(venue.id, {
      phone: '',
      slot: { hallId: venue.hallB, shiftId: venue.evening, date: desk.freshDate() },
      then: 'HOLD',
    });

    await schedule(booking.id, { between: [{ dueOn: nepalDay(3), shareBp: 2_000 }] }).expect(200);
    await confirm(booking.id, (await recorded(booking.id)).id).expect(200);
    await app.get(PaymentReminders).sendDue();

    expect(sms.sent).toEqual([]);
  });
});

/** Runs a read in the venue's own context, as a request to its routes would. */
const asVenue = <Result>(read: () => Promise<Result>) =>
  app.get(ClsService).run(() => {
    app.get(TenantContext).enter(venue.id);

    return read();
  });

describe('what the forward book and quote acceptance read', () => {
  it('counts only money seen: paid so far, advances held, and what falls due in a range', async () => {
    const booking = await heldBooking();

    await schedule(booking.id, { between: [{ dueOn: nepalDay(3), shareBp: 2_000 }] }).expect(200);
    await recorded(booking.id, { amountMinor: rupees(100_000), seen: true });
    await recorded(booking.id, { amountMinor: rupees(50_000) });

    const paid = await asVenue(() =>
      app
        .get(TenantPrismaService)
        .client.$transaction((transaction) => app.get(PaidSoFar).paidFor(transaction, booking.id)),
    );
    const reads = app.get(BookingMoneyReads);
    const before = await asVenue(() => reads.dueBetween(nepalDay(3), nepalDay(3)));

    expect(paid).toBe(rupees(100_000));
    expect(await asVenue(() => reads.heldAdvances())).toBeGreaterThanOrEqual(rupees(100_000));
    // The Rs 2 lakh instalment on day 3, unpaid: the 1 lakh seen went to the advance first.
    expect(before).toBeGreaterThanOrEqual(rupees(200_000));
    await recorded(booking.id, { amountMinor: rupees(400_000), seen: true });
    expect(await asVenue(() => reads.dueBetween(nepalDay(3), nepalDay(3)))).toBe(
      before - rupees(200_000),
    );
  });
});

describe('the waitlist', () => {
  it('texts a waiting family once when its slot frees, after the step commits', async () => {
    const slot = { hallId: venue.hallA, shiftId: venue.morning, date: desk.freshDate() };
    const holder = await desk.logEnquiry(venue.id, { slot, then: 'HOLD' });
    const waiting = await desk.logEnquiry(venue.id, {
      phone: '9812345671',
      slot,
      then: 'WAITLIST',
    });

    await desk.send('post', desk.path(venue.id, `/bookings/${holder.id}/release`)).expect(200);

    const events = await app.get(PrismaService).outboxEvent.findMany({
      where: { topic: WAITLIST_FREED_TOPIC },
    });
    const event = events.find(
      ({ payload }) => (payload as { bookingId?: string }).bookingId === waiting.id,
    );

    expect(event).toBeDefined();
    sms.reset();
    await app.get(WaitlistTexts).send(event?.payload);
    await app.get(WaitlistTexts).send(event?.payload);

    expect(sms.sent).toHaveLength(1);
    expect(sms.sent[0]).toMatchObject({ to: '+9779812345671', tag: 'waitlist' });
  });
});
