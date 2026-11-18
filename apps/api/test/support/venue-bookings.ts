import { randomUUID } from 'node:crypto';

import {
  bookingSchema,
  calendarSchema,
  hallSchema,
  organizationSchema,
  problemSchema,
  shiftSchema,
  type BookingView,
  type EnquiryInput,
  type Slot,
} from '@mela/contracts';
import { bikramSambatOfDate } from '@mela/i18n';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { PrismaService } from '#core/database/prisma.service.js';

import { DASHBOARD_ORIGIN, type Account } from './accounts.js';

/** A palace made through the API: two halls, a Grand Hall joining them, three shifts and terms. */
export type Venue = {
  id: string;
  hallA: string;
  hallB: string;
  grand: string;
  evening: string;
  wholeDay: string;
  morning: string;
};

type DeskArgs = {
  app: () => INestApplication<App>;
  owner: () => Account;
  /** The venue `bookingOf`, `stateOf` and the like read, once the file has made it. */
  venue: () => Venue;
};

const TERMS = {
  advanceBp: 3000,
  balanceDueDays: 7,
  holdDays: 3,
  guaranteeDays: 3,
  cancellation: [],
  notes: '',
};

/** The BS year and month a day is in, which the calendar is asked for. */
function bsMonthOf(date: string) {
  const day = bikramSambatOfDate(date);

  if (!day) {
    throw new Error(`No BS date for ${date}`);
  }

  return day;
}

/**
 * What the booking tests do through the API (doc 22, P1d), shared by `bookings.test.ts`, which
 * proves the double-booking guard and tenancy, and `booking-holds.test.ts`, which proves holds,
 * the waitlist and the calendar. Methods are arrows, so a test can take them out of the desk.
 */
export class BookingDesk {
  /** A date far enough ahead that no test's clock passes it, a fresh one for each test. */
  private nextDay = 0;

  constructor(private readonly args: DeskArgs) {}

  path = (organizationId: string, rest = '') => `/v1/organizations/${organizationId}/venue${rest}`;

  read = (url: string, account = this.args.owner()) =>
    request(this.args.app().getHttpServer()).get(url).set('Cookie', account.cookie);

  send = (
    method: 'post' | 'patch' | 'put' | 'delete',
    url: string,
    body?: object,
    account = this.args.owner(),
  ) =>
    request(this.args.app().getHttpServer())
      [method](url)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send(body);

  codeOf = (body: unknown) => problemSchema.parse(body).code;

  freshDate = () => {
    this.nextDay += 3;

    return new Date(Date.UTC(2027, 0, 1 + this.nextDay)).toISOString().slice(0, 10);
  };

  enquiry = (change: Partial<EnquiryInput> = {}): EnquiryInput => ({
    familyName: `Shrestha ${randomUUID().slice(0, 4)}`,
    phone: '9812345678',
    country: 'NP',
    occasion: 'WEDDING',
    guests: 300,
    notes: '',
    source: 'CALL',
    slot: null,
    then: 'NOTHING',
    ...change,
  });

  logEnquiry = async (
    organizationId: string,
    change: Partial<EnquiryInput> = {},
    account = this.args.owner(),
  ): Promise<BookingView> => {
    const response = await this.send(
      'post',
      this.path(organizationId, '/bookings'),
      this.enquiry(change),
      account,
    ).expect(201);

    return bookingSchema.parse(response.body);
  };

  hold = (organizationId: string, bookingId: string, slot: Slot, account = this.args.owner()) =>
    this.send('post', this.path(organizationId, `/bookings/${bookingId}/hold`), slot, account);

  /**
   * A venue as most tests want one: approved, so it may text its families. A new organisation
   * texts nobody until staff raise its trust level (decision 738); `booking-messages.test.ts`
   * passes `{ approved: false }` to test exactly that.
   */
  createVenue = async (
    account: Account,
    { approved = true }: { approved?: boolean } = {},
  ): Promise<Venue> => {
    const created = await this.send(
      'post',
      '/v1/organizations',
      {
        name: 'Utsav Party Palace',
        slug: `palace-${randomUUID()}`,
        currency: 'NPR',
        offers: 'VENUE',
      },
      account,
    ).expect(201);
    const id = organizationSchema.parse(created.body).id;

    if (approved) {
      await this.args
        .app()
        .get(PrismaService)
        .organizationPolicy.create({ data: { organizationId: id, trustLevel: 'STANDARD' } });
    }

    const make = async (part: string, body: object) =>
      (await this.send('post', this.path(id, part), body, account).expect(201)).body as unknown;
    const shift = async (name: string, startMinute: number, endMinute: number) =>
      shiftSchema.parse(await make('/shifts', { name, startMinute, endMinute })).id;
    const hall = async (name: string, partIds: string[] = []) =>
      hallSchema.parse(
        await make('/halls', {
          name,
          seatedCapacity: 300,
          floatingCapacity: 400,
          partIds,
          rents: [],
        }),
      ).id;

    const morning = await shift('Morning', 10 * 60, 15 * 60);
    const evening = await shift('Evening', 17 * 60, 22 * 60);
    const wholeDay = await shift('Whole day', 10 * 60, 22 * 60);
    const hallA = await hall('Shubha');
    const hallB = await hall('Mangal');
    const grand = await hall('Grand', [hallA, hallB]);

    await this.send('put', this.path(id, '/terms'), TERMS, account).expect(200);

    return { id, hallA, hallB, grand, evening, wholeDay, morning };
  };

  bookingOf = async (id: string): Promise<BookingView> =>
    bookingSchema.parse(
      (await this.read(this.path(this.args.venue().id, `/bookings/${id}`)).expect(200)).body,
    );

  slotOf = async (slot: Slot) => {
    const { year, month } = bsMonthOf(slot.date);
    const url = this.path(
      this.args.venue().id,
      `/calendar?year=${String(year)}&month=${String(month)}`,
    );
    const calendar = calendarSchema.parse((await this.read(url).expect(200)).body);

    return calendar.days
      .find(({ date }) => date === slot.date)
      ?.slots.find(({ hallId, shiftId }) => hallId === slot.hallId && shiftId === slot.shiftId);
  };

  stateOf = async (slot: Slot) => (await this.slotOf(slot))?.state;

  waitingOn = async (slot: Slot) => (await this.slotOf(slot))?.waiting;

  activeBlocks = async (hallId: string, date: string): Promise<number> => {
    const [row] = await this.args.app().get(PrismaService).$queryRaw<{ count: bigint }[]>`
      SELECT count(*) AS count FROM hall_block
      WHERE hall_id = ${hallId}::uuid AND released_at IS NULL
        AND during && tstzrange(${date}::date::timestamp AT TIME ZONE 'Asia/Kathmandu',
                                (${date}::date + 1)::timestamp AT TIME ZONE 'Asia/Kathmandu')`;

    return Number(row?.count ?? 0);
  };
}
