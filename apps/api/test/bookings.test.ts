import { bookingListSchema, shiftSchema, type OrganizationRole } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { addMember, createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';

/**
 * A venue's bookings (doc 22, P1d; decisions 690 to 698). What these prove is the promise the whole
 * product rests on: two people booking one physical hall at one time get one booking and one
 * refusal, whether they book the hall itself or a combined hall that stands on it, and the database
 * refuses it rather than the code. Then that each venue sees only its own, and who may do what.
 *
 * Its own database, as `booking-holds.test.ts` has, whose lapse sweep is global.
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
  stateOf,
  activeBlocks,
} = desk;

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('bookings');
  app = await createHttpApp();
  await assertOwnDatabase(app, 'bookings');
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

describe('one physical hall, one booking at a time', () => {
  it('gives two people holding one hall and shift at the same moment one hold and one refusal', async () => {
    const slot = { hallId: venue.hallA, shiftId: venue.evening, date: freshDate() };
    const [first, second] = await Promise.all([logEnquiry(venue.id), logEnquiry(venue.id)]);

    const responses = await Promise.all([
      hold(venue.id, first.id, slot),
      hold(venue.id, second.id, slot),
    ]);

    expect(responses.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([200, 409]);
    expect(codeOf(responses.find(({ status }) => status === 409)?.body)).toBe('SLOT_TAKEN');
    expect(await activeBlocks(slot.hallId, slot.date)).toBe(1);
  });

  it('gives a combined hall and one of its parts, held at the same moment, one hold and one refusal', async () => {
    const date = freshDate();
    const [part, combined] = await Promise.all([logEnquiry(venue.id), logEnquiry(venue.id)]);

    const responses = await Promise.all([
      hold(venue.id, part.id, { hallId: venue.hallB, shiftId: venue.evening, date }),
      hold(venue.id, combined.id, { hallId: venue.grand, shiftId: venue.evening, date }),
    ]);

    expect(responses.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([200, 409]);
    expect(codeOf(responses.find(({ status }) => status === 409)?.body)).toBe('SLOT_TAKEN');
  });

  it('logs an enquiry and holds the hall in one step, all or nothing', async () => {
    const slot = { hallId: venue.hallA, shiftId: venue.evening, date: freshDate() };
    const responses = await Promise.all(
      Array.from({ length: 6 }, () =>
        send('post', path(venue.id, '/bookings'), enquiry({ slot, then: 'HOLD' })),
      ),
    );

    expect(responses.filter(({ status }) => status === 201)).toHaveLength(1);
    expect(responses.filter(({ status }) => status === 409)).toHaveLength(5);
    // A refused hold leaves no enquiry behind: the manager logs the family on the waitlist instead.
    const held = bookingListSchema.parse(
      (await read(path(venue.id, '/bookings?status=HELD')).expect(200)).body,
    );

    expect(held.bookings.filter(({ slot: taken }) => taken?.date === slot.date)).toHaveLength(1);
  });

  it('refuses a shift that overlaps one already held, but not a free hall beside it', async () => {
    const date = freshDate();
    const day = await logEnquiry(venue.id, {
      slot: { hallId: venue.hallA, shiftId: venue.wholeDay, date },
      then: 'HOLD',
    });

    expect(day.status).toBe('HELD');

    const evening = await logEnquiry(venue.id);
    const refused = await hold(venue.id, evening.id, {
      hallId: venue.hallA,
      shiftId: venue.evening,
      date,
    }).expect(409);

    expect(codeOf(refused.body)).toBe('SLOT_TAKEN');
    await hold(venue.id, evening.id, { hallId: venue.hallB, shiftId: venue.evening, date }).expect(
      200,
    );
  });

  it('refuses the overlap in the database itself, whatever the code does', async () => {
    const booking = await logEnquiry(venue.id);
    const insert = (hour: number) => app.get(PrismaService).$executeRaw`
      INSERT INTO hall_block (id, organization_id, booking_id, hall_id, during)
      VALUES (gen_random_uuid(), ${venue.id}::uuid, ${booking.id}::uuid, ${venue.hallB}::uuid,
              tstzrange(${`2030-01-01T${String(hour)}:00:00Z`}::timestamptz,
                        ${`2030-01-01T${String(hour + 2)}:00:00Z`}::timestamptz, '[)'))`;

    await insert(10);
    await expect(insert(11)).rejects.toThrow(/hall_block_no_overlap/);
    // Touching ends don't overlap: a range is [start, end).
    await insert(12);
  });
});

describe('a hold against an edit of its venue (decision 678)', () => {
  /** The local minute of the day the booking's blocks start at, and the shift's own start. */
  async function startsOf(bookingId: string, shiftId: string) {
    const [row] = await app.get(PrismaService).$queryRaw<{ block: number; shift: number }[]>`
      SELECT
        (SELECT min(extract(epoch FROM (lower(during) AT TIME ZONE 'Asia/Kathmandu')::time) / 60)
         FROM hall_block WHERE booking_id = ${bookingId}::uuid AND released_at IS NULL)::int AS block,
        (SELECT start_minute FROM shift WHERE id = ${shiftId}::uuid) AS shift`;

    return row;
  }

  it('writes the blocks from the times that won, whichever goes first', async () => {
    for (let round = 0; round < 5; round += 1) {
      const shift = shiftSchema.parse(
        (
          await send('post', path(venue.id, '/shifts'), {
            name: `Lunch ${String(round)}`,
            startMinute: 11 * 60,
            endMinute: 13 * 60,
          }).expect(201)
        ).body,
      );
      const booking = await logEnquiry(venue.id);
      const slot = { hallId: venue.hallB, shiftId: shift.id, date: freshDate() };

      const [edit, held] = await Promise.all([
        send('patch', path(venue.id, `/shifts/${shift.id}`), {
          name: shift.name,
          startMinute: 14 * 60,
          endMinute: 16 * 60,
        }),
        hold(venue.id, booking.id, slot),
      ]);

      expect(held.status).toBe(200);
      // The edit went first and the hold read its times, or the hold went first and the edit was
      // refused because a booking now stands on the shift.
      expect([200, 409]).toContain(edit.status);
      expect(await startsOf(booking.id, shift.id)).toEqual({
        block: edit.status === 200 ? 14 * 60 : 11 * 60,
        shift: edit.status === 200 ? 14 * 60 : 11 * 60,
      });
    }
  });
});

describe('tenancy and roles', () => {
  it('shows each venue only its own bookings, and lets none reach another’s', async () => {
    const ours = await logEnquiry(venue.id);
    const rivalOwner = await createAccount(app);
    const rival = await createVenue(rivalOwner);

    const list = bookingListSchema.parse(
      (await read(path(rival.id, '/bookings'), rivalOwner).expect(200)).body,
    );

    expect(list.bookings).toEqual([]);
    expect(
      codeOf((await read(path(rival.id, `/bookings/${ours.id}`), rivalOwner).expect(404)).body),
    ).toBe('BOOKING_NOT_FOUND');
    await send(
      'post',
      path(rival.id, `/bookings/${ours.id}/cancel`),
      { reason: '' },
      rivalOwner,
    ).expect(404);

    // The rival's enquiry naming our hall is refused, and our calendar never sees the rival.
    const theirs = await logEnquiry(rival.id, {}, rivalOwner);
    const slot = { hallId: venue.hallA, shiftId: venue.evening, date: freshDate() };
    const reached = await hold(rival.id, theirs.id, slot, rivalOwner).expect(422);

    expect(codeOf(reached.body)).toBe('SLOT_NOT_FOUND');
    await hold(
      rival.id,
      theirs.id,
      { ...slot, hallId: rival.hallA, shiftId: rival.evening },
      rivalOwner,
    ).expect(200);
    expect(await stateOf(slot)).toBe('FREE');
  });

  it.each<[OrganizationRole, number, number]>([
    ['event_manager', 200, 201],
    ['finance', 200, 403],
    ['door_staff', 403, 403],
  ])('lets a %s read (%i) and log (%i)', async (role, readStatus, writeStatus) => {
    const member = await createAccount(app);

    await addMember(app, venue.id, member, role);
    await read(path(venue.id, '/bookings'), member).expect(readStatus);
    await send('post', path(venue.id, '/bookings'), enquiry(), member).expect(writeStatus);
  });
});
