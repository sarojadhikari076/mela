import {
  functionSheetDaySchema,
  functionSheetSchema,
  problemSchema,
  type BookingView,
  type FunctionSheet,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { addMember, createAccount, createOrganization, type Account } from './support/accounts.js';
import { MoneyDesk } from './support/booking-money.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * The function sheet (doc 22, P1h; decision 680): what the kitchen, the decorators and the floor
 * work from. The hall, the shift and its times, the family, the plates guaranteed, the package's
 * menu, the add-ons and the notes. The family's number only for the venue's own roles, door staff
 * read the rest; what the family still owes only for those who read money, and never on the PDF.
 */
let app: INestApplication<App>;
let owner: Account;
let venue: Venue;
let sms: FakeSms;
let agreed: BookingView;
let phone: string;

const NOTES = 'Vegetarian counter for 80. The bride’s family arrives at 16:30.';

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const quotes = new QuoteDesk({ app: () => app, venue: () => venue, desk });
const cash = new MoneyDesk(desk, () => venue);
const { path, read, codeOf, freshDate } = desk;

const sheetPath = (bookingId: string, rest = '') =>
  path(venue.id, `/bookings/${bookingId}/function-sheet${rest}`);

const sheetOf = async (bookingId: string, account = owner): Promise<FunctionSheet> =>
  functionSheetSchema.parse((await read(sheetPath(bookingId), account).expect(200)).body);

/** A member of the venue in a role, made for the test. */
async function member(role: 'finance' | 'event_manager' | 'door_staff' | 'seller') {
  const account = await createAccount(app);

  await addMember(app, venue.id, account, role);

  return account;
}

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  owner = await createAccount(app);
  venue = await desk.createVenue(owner);
  await quotes.setUpCard();

  // A wedding the family agreed: Standard for 300 plates, the stage and a mocktail a plate, on a
  // schedule with its advance seen paid, so it is confirmed with the rest still to pay.
  phone = quotes.newMobile();

  const held = await desk.logEnquiry(venue.id, {
    phone,
    notes: NOTES,
    slot: { hallId: venue.hallA, shiftId: venue.evening, date: freshDate() },
    then: 'HOLD',
  });
  const { call } = quotes.family(await quotes.quoteOf(held.id));

  await call('post', '/code').expect(200);
  await call('post', '/accept', { code: sms.codeFor(phone) ?? '' }).expect(200);
  agreed = await desk.bookingOf(held.id);
  await cash.schedule(agreed.id, { totalMinor: agreed.totalMinor ?? 0 }).expect(200);
  await cash.recorded(agreed.id, { amountMinor: agreed.advanceMinor ?? 0, seen: true });
  agreed = await desk.bookingOf(held.id);
});

afterAll(async () => {
  await app.close();
});

describe('a function the family agreed', () => {
  it('says what the kitchen cooks, for how many, where and when', async () => {
    const sheet = await sheetOf(agreed.id);

    expect(agreed.status).toBe('CONFIRMED');
    expect(sheet).toMatchObject({
      bookingId: agreed.id,
      status: 'CONFIRMED',
      familyName: agreed.familyName,
      occasion: agreed.occasion,
      hallName: 'Shubha',
      shiftName: 'Evening',
      startMinute: 17 * 60,
      endMinute: 22 * 60,
      date: agreed.slot?.date,
      plates: 300,
      package: { name: 'Standard', menu: ['Chicken choila', 'Sel roti'] },
      hallIncluded: true,
      addOns: [
        { name: 'Stage', quantity: 1 },
        { name: 'Mocktail', quantity: 300 },
      ],
      notes: NOTES,
    });
  });

  it('gives the venue’s roles the family’s number and what they still owe', async () => {
    const money = await cash.moneyOf(agreed.id);
    const [finance, manager] = await Promise.all([member('finance'), member('event_manager')]);

    for (const account of [owner, finance, manager]) {
      const sheet = await sheetOf(agreed.id, account);

      expect(sheet.familyPhone).toBe(agreed.phone);
      expect(sheet.balanceDue).toEqual({ amountMinor: money.dueMinor, currency: 'NPR' });
    }

    expect(money.dueMinor).toBeGreaterThan(0);
  });

  it('lets door staff read the sheet, without the number or the money', async () => {
    const sheet = await sheetOf(agreed.id, await member('door_staff'));

    expect(sheet).toMatchObject({ familyName: agreed.familyName, familyPhone: null });
    expect(sheet.balanceDue).toBeNull();
    expect(sheet.package?.menu).toEqual(['Chicken choila', 'Sel roti']);
  });
});

describe('a hold with no quote yet', () => {
  it('has a sheet from what the family asked for: their guests, no package', async () => {
    const held = await desk.logEnquiry(venue.id, {
      guests: 180,
      slot: { hallId: venue.hallB, shiftId: venue.morning, date: freshDate() },
      then: 'HOLD',
    });
    const sheet = await sheetOf(held.id);

    expect(sheet).toMatchObject({
      status: 'HELD',
      hallName: 'Mangal',
      shiftName: 'Morning',
      plates: 180,
      package: null,
      addOns: [],
      balanceDue: null,
    });
  });

  it('has none for an enquiry with no date, or a cancelled booking', async () => {
    const enquiry = await desk.logEnquiry(venue.id);
    const cancelled = await desk.logEnquiry(venue.id, {
      slot: { hallId: venue.hallB, shiftId: venue.evening, date: freshDate() },
      then: 'HOLD',
    });

    await desk
      .send('post', path(venue.id, `/bookings/${cancelled.id}/cancel`), { reason: '' })
      .expect(200);

    for (const { id } of [enquiry, cancelled]) {
      expect(codeOf((await read(sheetPath(id)).expect(409)).body)).toBe('NO_FUNCTION_SHEET');
    }
  });
});

describe('a day’s functions', () => {
  it('lists every function on the day, by shift and hall, and nothing cancelled', async () => {
    const date = agreed.slot?.date ?? '';
    const sameDay = await desk.logEnquiry(venue.id, {
      slot: { hallId: venue.hallB, shiftId: venue.morning, date },
      then: 'HOLD',
    });
    const response = await read(path(venue.id, `/function-sheets?date=${date}`)).expect(200);
    const day = functionSheetDaySchema.parse(response.body);

    expect(day.date).toBe(date);
    // The morning before the evening.
    expect(day.sheets.map(({ bookingId }) => bookingId)).toEqual([sameDay.id, agreed.id]);
  });

  it('lists the functions of a run of days, by day, without the money (decision 826)', async () => {
    const first = freshDate();
    const later = freshDate();
    // Logged the later day first, so the order can only come from the days.
    const onLater = await desk.logEnquiry(venue.id, {
      slot: { hallId: venue.hallA, shiftId: venue.morning, date: later },
      then: 'HOLD',
    });
    const onFirst = await desk.logEnquiry(venue.id, {
      slot: { hallId: venue.hallA, shiftId: venue.morning, date: first },
      then: 'HOLD',
    });
    const days = functionSheetDaySchema.parse(
      (await read(path(venue.id, `/function-sheets?date=${first}&to=${later}`)).expect(200)).body,
    );

    expect(days).toMatchObject({ date: first, to: later });
    expect(days.sheets.map(({ bookingId }) => bookingId)).toEqual([onFirst.id, onLater.id]);
    // A list of days reads no money, whoever asks; one function's sheet does.
    expect(days.sheets.every(({ balanceDue }) => balanceDue === null)).toBe(true);
  });

  it('refuses a run of days that ends before it starts, or runs past 32 days', async () => {
    await read(path(venue.id, '/function-sheets?date=2027-03-10&to=2027-03-01')).expect(422);
    await read(path(venue.id, '/function-sheets?date=2027-01-01&to=2027-03-01')).expect(422);
  });

  it('is read by door staff too, without numbers or money', async () => {
    const door = await member('door_staff');
    const date = agreed.slot?.date ?? '';
    const day = functionSheetDaySchema.parse(
      (await read(path(venue.id, `/function-sheets?date=${date}`), door).expect(200)).body,
    );

    expect(day.sheets.length).toBeGreaterThan(0);
    expect(day.sheets.every(({ familyPhone, balanceDue }) => !familyPhone && !balanceDue)).toBe(
      true,
    );
  });
});

describe('the printed sheet', () => {
  it('is a PDF in English or Nepali', async () => {
    for (const language of ['en', 'ne']) {
      const response = await read(sheetPath(agreed.id, `.pdf?language=${language}`))
        .buffer(true)
        .expect(200)
        .expect('content-type', 'application/pdf');

      expect((response.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    }
  });
});

describe('who reads it', () => {
  it('is no one else’s: another venue, a seller, a stranger, a ticket-only organisation', async () => {
    const rivalOwner = await createAccount(app);
    const rival = await desk.createVenue(rivalOwner);
    const seller = await member('seller');
    const stranger = await createAccount(app);
    const organizer = await createAccount(app);
    const { id: ticketsOnly } = await createOrganization(app, organizer);

    await read(path(rival.id, `/bookings/${agreed.id}/function-sheet`), rivalOwner).expect(404);
    await read(sheetPath(agreed.id), seller).expect(403);
    await read(sheetPath(agreed.id), stranger).expect(404);

    const refused = await read(
      path(ticketsOnly, `/function-sheets?date=${freshDate()}`),
      organizer,
    ).expect(403);

    expect(problemSchema.parse(refused.body).code).toBe('LINE_NOT_OFFERED');
  });
});
