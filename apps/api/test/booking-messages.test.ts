import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { BookingMessages } from '../src/modules/messaging/index.js';
import { LimitReachedError, OrganizationLimits } from '../src/modules/platform-settings/index.js';

import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';

/**
 * Decision 721: a message belongs to an event or to a booking. A venue texts a family about their
 * booking, a receipt or a reminder, on the venue's plan rather than a buyer's fee: each text is
 * recorded against the booking, counted for the organisation, and refused once the day's texts are
 * used up, since nobody has paid for it. `ticket-texts.test.ts` proves an event's texts are as
 * they were.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let messages: BookingMessages;
let sms: FakeSms;

let owner: Account;

const FAMILY = '+9779812345678';

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => ({}) as Venue });
/** A booking at each venue the tests make, for texts that don't care which. */
const bookings = new Map<string, string>();

const bookingAt = async (organizationId: string) =>
  (await desk.logEnquiry(organizationId, {}, owner)).id;

/** A palace with one family's enquiry, each with an owner of its own (decision 492). */
async function venue({ approved = true } = {}): Promise<string> {
  owner = await createAccount(app);

  const { id } = await desk.createVenue(owner, { approved });

  bookings.set(id, await bookingAt(id));

  return id;
}

const remind = (
  organizationId: string,
  {
    bookingId = bookings.get(organizationId) ?? '',
    to = FAMILY,
    key = `reminder:${randomUUID()}`,
  } = {},
) =>
  messages.send({
    organizationId,
    bookingId,
    purpose: 'REMINDER',
    key,
    to,
    text: 'Utsav Party Palace: Rs 50,000 is due on 25 Mangsir for your booking.',
    tag: 'reminder',
  });

/** All but `left` of today's texts used, as if the organisation had sent them. */
async function useTextsLeaving(organizationId: string, left: number): Promise<void> {
  const max = await app.get(OrganizationLimits).limitFor(organizationId, 'smsPerDay');

  await prisma.organizationDailyUsage.create({
    data: {
      organizationId,
      key: 'smsPerDay',
      day: new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`),
      used: max - left,
    },
  });
}

/** Today's texts, as `organization_daily_usage` holds them for the organisation. */
async function textsToday(organizationId: string): Promise<number> {
  const row = await prisma.organizationDailyUsage.findFirst({
    where: { organizationId, key: 'smsPerDay' },
    orderBy: { day: 'desc' },
  });

  return row?.used ?? 0;
}

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
  messages = app.get(BookingMessages);
});

beforeEach(() => {
  sms.reset();
});

afterAll(async () => {
  await app.close();
});

describe('texting a family about their booking', () => {
  it('sends it and records it against the booking, with no event, order or checkout', async () => {
    const organizationId = await venue();
    const bookingId = await bookingAt(organizationId);

    expect(await remind(organizationId, { bookingId })).toBe('SENT');
    expect(sms.sent).toMatchObject([{ to: FAMILY, tag: 'reminder' }]);
    expect(await prisma.message.findMany({ where: { bookingId } })).toMatchObject([
      {
        organizationId,
        bookingId,
        eventId: null,
        orderId: null,
        checkoutId: null,
        purpose: 'REMINDER',
        sendKey: expect.stringMatching(/^reminder:/) as string,
        status: 'SENT',
        provider: 'SPARROW',
        segments: 1,
      },
    ]);
  });

  it('counts each text sent on the venue’s plan, and none the gateway refused', async () => {
    const organizationId = await venue();
    const other = await venue();
    const since = new Date(Date.now() - 60_000);

    sms.refused.add('+9779800000000');
    await remind(organizationId);
    await remind(organizationId);
    expect(await remind(organizationId, { to: '+9779800000000' })).toBe('REFUSED');

    expect(await messages.sentSince(organizationId, since)).toEqual({ texts: 2, segments: 2 });
    expect(await messages.sentSince(other, since)).toEqual({ texts: 0, segments: 0 });
    // The day's allowance is taken before the gateway is asked, so the refused one took one too.
    expect(await textsToday(organizationId)).toBe(3);
  });

  it('sends a text once, and uses one of the day’s, however often a job asks with its key', async () => {
    const organizationId = await venue();
    const bookingId = await bookingAt(organizationId);
    const key = 'receipt:2083-84-7';

    expect(
      await Promise.all([1, 2, 3].map(() => remind(organizationId, { bookingId, key }))),
    ).toEqual(expect.arrayContaining(['SENT', 'ALREADY_SENT']));
    expect(await remind(organizationId, { bookingId, key })).toBe('ALREADY_SENT');
    expect(sms.sent).toHaveLength(1);
    expect(await prisma.message.count({ where: { bookingId } })).toBe(1);
    expect(await textsToday(organizationId)).toBe(1);
  });

  it('answers a key already sent even once the day’s texts are used up', async () => {
    const organizationId = await venue();
    const bookingId = await bookingAt(organizationId);
    const key = 'reminder:instalment-2:2083-08-25';

    await useTextsLeaving(organizationId, 1);
    expect(await remind(organizationId, { bookingId, key })).toBe('SENT');

    // A reminder job scanning again what is due asks for the same key, and is told it went.
    expect(await remind(organizationId, { bookingId, key })).toBe('ALREADY_SENT');
    await expect(remind(organizationId)).rejects.toBeInstanceOf(LimitReachedError);
    expect(sms.sent).toHaveLength(1);
  });

  it('is refused, and sends nothing, once the organisation’s texts for the day are used up', async () => {
    const organizationId = await venue();

    await useTextsLeaving(organizationId, 0);

    await expect(remind(organizationId)).rejects.toBeInstanceOf(LimitReachedError);
    expect(sms.sent).toEqual([]);
    expect(await prisma.message.count({ where: { organizationId } })).toBe(0);
  });

  // Decision 738: a new organisation's texts wait for staff, and no number is texted endlessly.
  it('texts nobody from a venue staff have not approved yet', async () => {
    const organizationId = await venue({ approved: false });

    await expect(remind(organizationId)).rejects.toBeInstanceOf(LimitReachedError);
    expect(sms.sent).toEqual([]);
  });

  it('texts one number at most ten times a day from one venue, and others still', async () => {
    const organizationId = await venue();

    for (let index = 0; index < 10; index += 1) {
      expect(await remind(organizationId)).toBe('SENT');
    }

    await expect(remind(organizationId)).rejects.toMatchObject({
      meta: { limit: 'textsToOneNumberPerDay' },
    });
    expect(await remind(organizationId, { to: '+9779801234567' })).toBe('SENT');
    expect(sms.sent).toHaveLength(11);
  });

  it('sends only as many as are left, when many are sent at once', async () => {
    const organizationId = await venue();

    await useTextsLeaving(organizationId, 2);

    const outcomes = await Promise.allSettled(
      Array.from({ length: 6 }, () => remind(organizationId)),
    );

    expect(outcomes.filter(({ status }) => status === 'fulfilled')).toHaveLength(2);
    expect(sms.sent).toHaveLength(2);
    expect(await textsToday(organizationId)).toBe(
      await app.get(OrganizationLimits).limitFor(organizationId, 'smsPerDay'),
    );
  });
});

describe('what a message belongs to', () => {
  type Subject = {
    purpose: string;
    eventId?: string;
    bookingId?: string;
    sendKey?: string;
    orderId?: string;
    checkoutId?: string;
  };

  const row = (organizationId: string, subject: Subject) =>
    prisma.message.create({
      data: { organizationId, channel: 'SMS', provider: 'SPARROW', ...subject },
    });

  it('is refused unless it is an event’s or a booking’s, and not both', async () => {
    const organizationId = await venue();

    // CHECKs are tested before the foreign keys, so neither id has to exist. With no subject at
    // all, `message_belongs` may be the one that answers first.
    await expect(row(organizationId, { purpose: 'REMINDER' })).rejects.toThrow(
      /message_(one_subject|belongs)/,
    );
    await expect(
      row(organizationId, {
        purpose: 'REMINDER',
        eventId: randomUUID(),
        bookingId: randomUUID(),
        sendKey: 'reminder:1',
      }),
    ).rejects.toThrow(/message_one_subject/);
  });

  it('holds a booking to a booking’s purposes and a key, with no order or checkout', async () => {
    const organizationId = await venue();
    const booking = () => ({ bookingId: randomUUID(), sendKey: `receipt:${randomUUID()}` });

    for (const refused of [
      { purpose: 'TICKETS', ...booking() },
      { purpose: 'RESEND', ...booking(), orderId: randomUUID() },
      { purpose: 'CODE', ...booking(), checkoutId: randomUUID() },
      { purpose: 'RECEIPT', ...booking(), orderId: randomUUID() },
      { purpose: 'REMINDER', ...booking(), checkoutId: randomUUID() },
      { purpose: 'RECEIPT', bookingId: randomUUID() },
    ]) {
      await expect(row(organizationId, refused)).rejects.toThrow(/message_belongs/);
    }

    await expect(
      row(organizationId, {
        purpose: 'RECEIPT',
        bookingId: bookings.get(organizationId) ?? '',
        sendKey: 'receipt:kept',
      }),
    ).resolves.toMatchObject({
      purpose: 'RECEIPT',
    });
  });
});
