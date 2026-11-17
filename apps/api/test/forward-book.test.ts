import {
  forwardBookSchema,
  problemSchema,
  type BookingMoney,
  type ForwardBook,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { addMember, createAccount, createOrganization, type Account } from './support/accounts.js';
import { MoneyDesk, rupees } from './support/booking-money.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';

/**
 * A venue's forward book (doc 22, P1h; decision 679), on 20 November 2026, which is 4 Mangsir 2083:
 * Mangsir's eight saait days are all still to come, and Poush has none. Each venue reads only its
 * own book, and every role on the venue's side reads it.
 */
const NOW = new Date('2026-11-20T06:00:00Z');
const TOMORROW = new Date('2026-11-21T06:00:00Z');
/** Mangsir's saait days in BS 2083, which the migration loads (decision 676). */
const MANGSIR_SAAIT = [
  '2026-11-25',
  '2026-11-26',
  '2026-12-02',
  '2026-12-03',
  '2026-12-05',
  '2026-12-10',
  '2026-12-11',
  '2026-12-12',
];

let app: INestApplication<App>;
let dropDatabase: () => Promise<void>;
let owner: Account;
let venue: Venue;
let book: ForwardBook;
let money: BookingMoney;
const ids: Record<'confirmed' | 'lapsing' | 'later' | 'enquiry' | 'waiting', string> = {
  confirmed: '',
  lapsing: '',
  later: '',
  enquiry: '',
  waiting: '',
};

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const cash = new MoneyDesk(desk, () => venue);
const { path, read, logEnquiry, createVenue } = desk;

const bookOf = async (organizationId: string, account = owner) =>
  forwardBookSchema.parse(
    (await read(path(organizationId, '/forward-book'), account).expect(200)).body,
  );

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('forward_book');
  app = await createHttpApp();
  await assertOwnDatabase(app, 'forward_book');
  vi.spyOn(app.get(Clock), 'now').mockReturnValue(NOW);
  owner = await createAccount(app);
  venue = await createVenue(owner);

  const prisma = app.get(PrismaService);
  const hold = (hallId: string, shiftId: string, date: string) =>
    logEnquiry(venue.id, { slot: { hallId, shiftId, date }, then: 'HOLD' });

  // The Grand Hall's evening on Mangsir's first saait day, confirmed.
  ids.confirmed = (await hold(venue.grand, venue.evening, '2026-11-25')).id;
  await prisma.booking.update({
    where: { id: ids.confirmed },
    data: { status: 'CONFIRMED', heldUntil: null, confirmedAt: NOW },
  });
  // A hold this week that lapses tomorrow.
  ids.lapsing = (await hold(venue.hallA, venue.morning, '2026-11-22')).id;
  await prisma.booking.update({ where: { id: ids.lapsing }, data: { heldUntil: TOMORROW } });
  // A hold on a later saait day, beyond the week.
  ids.later = (await hold(venue.hallB, venue.morning, '2026-12-02')).id;
  ids.enquiry = (await logEnquiry(venue.id)).id;
  ids.waiting = (
    await logEnquiry(venue.id, {
      slot: { hallId: venue.hallA, shiftId: venue.evening, date: '2026-11-25' },
      then: 'WAITLIST',
    })
  ).id;

  // The 2 December hold's schedule: its advance seen paid, more recorded and not yet seen, and
  // its balance due on 25 November, seven days before, inside this week.
  await cash.schedule(ids.later, { totalMinor: rupees(1_000_000) }).expect(200);
  await cash.recorded(ids.later, { amountMinor: rupees(300_000), seen: true });
  await cash.recorded(ids.later, { amountMinor: rupees(50_000) });
  money = await cash.moneyOf(ids.later);

  book = await bookOf(venue.id);
});

afterAll(async () => {
  vi.restoreAllMocks();
  await app.close();
  await dropDatabase();
});

describe('the week', () => {
  it('lists this week’s held and confirmed functions by day, and nothing beyond it', () => {
    expect([book.today, book.weekEnd]).toEqual(['2026-11-20', '2026-11-26']);
    expect(book.functions.map(({ id, status }) => [id, status])).toEqual([
      [ids.lapsing, 'HELD'],
      [ids.confirmed, 'CONFIRMED'],
    ]);
  });

  it('lists the holds about to lapse, and the enquiries holding nothing', () => {
    expect(book.lapsing).toEqual({
      count: 1,
      items: [expect.objectContaining({ id: ids.lapsing })],
    });
    expect(book.enquiries.count).toBe(2);
    expect(book.enquiries.items.map(({ id }) => id).toSorted()).toEqual(
      [ids.enquiry, ids.waiting].toSorted(),
    );
  });

  it('lists the families waiting on a slot', () => {
    expect(book.waitlist.count).toBe(1);
    expect(book.waitlist.items[0]).toMatchObject({
      bookingId: ids.waiting,
      hallId: venue.hallA,
      shiftId: venue.evening,
      date: '2026-11-25',
      freedAt: null,
    });
  });

  it('counts the advances seen for functions to come, and what falls due this week unpaid', () => {
    const dueThisWeek = money.instalments
      .filter(({ dueOn }) => dueOn >= book.today && dueOn <= book.weekEnd)
      .reduce((total, { dueMinor }) => total + dueMinor, 0);

    // Money recorded but not yet seen is not held: a cashier hasn't seen it arrive (decision 725).
    expect(book.money).toEqual({
      heldAdvances: { amountMinor: rupees(300_000), currency: 'NPR' },
      dueThisWeek: { amountMinor: dueThisWeek, currency: 'NPR' },
    });
    expect(dueThisWeek).toBe(rupees(700_000));
  });
});

describe('the saait months', () => {
  it('counts Mangsir’s saait slots: one sold, one held, those they stand on taken', () => {
    const [mangsir] = book.saait;

    expect(mangsir).toMatchObject({ year: 2083, month: 8, known: true, days: MANGSIR_SAAIT });
    // Three halls, three shifts, eight days. The Grand evening takes both halls' evenings and all
    // three whole days; Mangal's held morning, on another day, takes the Grand morning and the two
    // whole days that stand on Mangal.
    expect(mangsir?.total).toEqual({ sold: 1, held: 1, taken: 8, free: 62, passed: 0 });
    expect(
      mangsir?.slots.find(
        ({ hallId, shiftId }) => hallId === venue.grand && shiftId === venue.evening,
      ),
    ).toMatchObject({ sold: 1, free: 7 });
  });

  it('says Poush has none, in a year whose list is entered', () => {
    expect(book.saait[1]).toMatchObject({ year: 2083, month: 9, known: true, days: [] });
  });
});

describe('who reads it', () => {
  it('is each venue’s own: another venue’s book is empty', async () => {
    const stranger = await createAccount(app);
    const theirs = await bookOf((await createVenue(stranger)).id, stranger);

    expect(theirs.functions).toEqual([]);
    expect([theirs.lapsing.count, theirs.enquiries.count, theirs.waitlist.count]).toEqual([
      0, 0, 0,
    ]);
    expect(theirs.saait[0]?.total).toMatchObject({ sold: 0, held: 0, taken: 0 });
  });

  it('is read by finance and event managers, not door staff or a stranger', async () => {
    const [finance, manager, door, stranger] = await Promise.all([
      createAccount(app),
      createAccount(app),
      createAccount(app),
      createAccount(app),
    ]);

    await addMember(app, venue.id, finance, 'finance');
    await addMember(app, venue.id, manager, 'event_manager');
    await addMember(app, venue.id, door, 'door_staff');

    await bookOf(venue.id, finance);
    await bookOf(venue.id, manager);
    await read(path(venue.id, '/forward-book'), door).expect(403);
    await read(path(venue.id, '/forward-book'), stranger).expect(404);
  });

  it('isn’t there for an organisation that only sells tickets', async () => {
    const organizer = await createAccount(app);
    const { id } = await createOrganization(app, organizer);
    const response = await read(path(id, '/forward-book'), organizer).expect(403);

    expect(problemSchema.parse(response.body).code).toBe('LINE_NOT_OFFERED');
  });
});
