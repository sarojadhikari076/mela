import { FAMILY_TOKEN_HEADER, familySessionSchema, occasionListSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { signFamilySession } from '#core/family-proof/family-session.js';
import { Clock } from '#core/time/clock.js';

import { FAMILY_CODE_REQUESTED_TOPIC } from '../src/modules/hosts/index.js';

import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { familyCodeHandler } from './support/handlers.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';
import { QuoteDesk } from './support/venue-quotes.js';

/**
 * K1.3's expand half (ADR 0013, decisions 1105 and 1112): every palace booking with family data
 * has an occasion with the booking's own id, its host the booking's number and its co-hosts the
 * delegates with their own ids, and the family pack's rows carry the occasion beside the booking.
 * Code still writing the old way keeps it whole, through the database's own triggers, so nothing
 * is re-sealed and every link, push and gift's seal stays valid.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let sms: FakeSms;
let owner: Account;
let venue: Venue;
let handler: ReturnType<typeof familyCodeHandler>;
const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const quotes = new QuoteDesk({ app: () => app, venue: () => venue, desk });
const { newMobile } = quotes;
const e164 = (mobile: string) => `+977${mobile}`;
const http = () => request(app.getHttpServer());

function heldFor(mobile: string | null, change: object = {}) {
  return desk.logEnquiry(venue.id, {
    phone: mobile ?? '',
    slot: { hallId: venue.hallA, shiftId: venue.evening, date: desk.freshDate() },
    then: 'HOLD',
    ...change,
  });
}

async function prove(mobile: string): Promise<string> {
  await http().post('/v1/family/codes').send({ phone: mobile, country: 'NP' }).expect(202);

  const queued = await prisma.outboxEvent.findFirstOrThrow({
    where: {
      topic: FAMILY_CODE_REQUESTED_TOPIC,
      payload: { path: ['phone'], equals: e164(mobile) },
    },
    orderBy: { id: 'desc' },
  });

  await handler.handle(queued.payload);

  const session = await http()
    .post('/v1/family/sessions')
    .send({ phone: mobile, country: 'NP', code: sms.codeFor(mobile) ?? '' })
    .expect(200);

  return familySessionSchema.parse(session.body).token;
}

const asFamily = (
  token: string,
  method: 'post' | 'patch' | 'delete',
  path: string,
  body?: object,
) => http()[method](`/v1/family${path}`).set(FAMILY_TOKEN_HEADER, token).send(body);

const occasionOf = (id: string) =>
  prisma.occasion.findUnique({
    where: { id },
    include: { members: { orderBy: { createdAt: 'asc' } } },
  });

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
  handler = familyCodeHandler(app, fakeEmails().sender, sms.sender);
  owner = await createAccount(app);
  venue = await desk.createVenue(owner);
});

afterAll(async () => {
  await app.close();
});

describe('a palace booking’s occasion (K1.3, expand)', () => {
  it('is made with the booking’s own id once a family’s booking is held', async () => {
    const host = newMobile();
    const booking = await heldFor(host, { occasion: 'RECEPTION', guests: 450 });
    const occasion = await occasionOf(booking.id);

    expect(occasion).toMatchObject({
      id: booking.id,
      kind: 'WEDDING',
      title: booking.familyName,
      status: 'PLANNING',
      setting: 'VENUE',
      guestEstimate: 450,
    });
    const row = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });

    expect(occasion?.date).toEqual(row.date);
    expect(occasion?.members.map(({ role, phone }) => [role, phone])).toEqual([
      ['HOST', e164(host)],
    ]);
    expect(row.occasionId).toBe(booking.id);
  });

  it('isn’t made for an enquiry, or for a booking with no family number', async () => {
    const enquiry = await desk.logEnquiry(venue.id, { phone: newMobile() });
    const nameless = await heldFor(null);

    expect(await occasionOf(enquiry.id)).toBeNull();
    expect(await occasionOf(nameless.id)).toBeNull();
  });

  it('follows the booking’s day, guests and state, and its number while the venue corrects it', async () => {
    const booking = await heldFor(newMobile());
    const corrected = newMobile();

    await prisma.booking.update({
      where: { id: booking.id },
      data: { guests: 120, familyPhone: e164(corrected) },
    });

    const followed = await occasionOf(booking.id);

    expect(followed?.guestEstimate).toBe(120);
    expect(
      followed?.members.filter(({ removedAt }) => removedAt === null).map(({ phone }) => phone),
    ).toEqual([e164(corrected)]);

    await desk
      .send('post', desk.path(venue.id, `/bookings/${booking.id}/cancel`), { reason: 'Date moved' })
      .expect(200);
    expect((await occasionOf(booking.id))?.status).toBe('CANCELLED');
  });
});

describe('the family pack on its occasion (K1.3, expand)', () => {
  it('takes each delegate as a co-host with the delegate’s id, and follows them', async () => {
    const host = newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);
    const added = await asFamily(token, 'post', `/bookings/${booking.id}/delegates`, {
      name: 'Ram Mama',
      phone: newMobile(),
      country: 'NP',
      permissions: ['GUESTS', 'GIFTS'],
    }).expect(201);
    const delegateId = (added.body as { id: string }).id;
    const member = await prisma.occasionMember.findUnique({ where: { id: delegateId } });

    expect(member).toMatchObject({
      occasionId: booking.id,
      role: 'COHOST',
      name: 'Ram Mama',
      permissions: ['GUESTS', 'GIFTS'],
      removedAt: null,
    });

    await asFamily(token, 'patch', `/bookings/${booking.id}/delegates/${delegateId}`, {
      permissions: ['MONEY'],
    }).expect(200);
    expect(
      (await prisma.occasionMember.findUnique({ where: { id: delegateId } }))?.permissions,
    ).toEqual(['MONEY']);

    await asFamily(token, 'delete', `/bookings/${booking.id}/delegates/${delegateId}`).expect(204);
    expect(
      (await prisma.occasionMember.findUnique({ where: { id: delegateId } }))?.removedAt,
    ).not.toBeNull();
  });

  it('puts the occasion on the family pack’s rows beside the booking', async () => {
    const host = newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);

    await asFamily(token, 'post', `/bookings/${booking.id}/households`, {
      name: 'Thapa family',
      invited: 4,
      phone: '',
      country: 'NP',
    }).expect(201);

    const households = await prisma.household.findMany({ where: { bookingId: booking.id } });

    expect(households.map(({ occasionId }) => occasionId)).toEqual([booking.id]);
  });
});

describe('a palace booking’s function for the family (K1.3, expand)', () => {
  it('opens on the host’s functions, and no one else’s', async () => {
    const host = newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);
    const response = await http().get('/v1/occasions').set(FAMILY_TOKEN_HEADER, token);

    const listed = occasionListSchema.parse(response.body);

    expect(listed.occasions.map(({ id }) => id)).toContain(booking.id);

    // A number no booking knows is texted no family code, so its proof is signed as the API would.
    const stranger = signFamilySession(
      e164(newMobile()),
      app.get(Clock).now(),
      app.get(EnvService).get('TICKET_SIGNING_SECRET'),
    ).token;

    await http().get(`/v1/occasions/${booking.id}`).set(FAMILY_TOKEN_HEADER, stranger).expect(404);
  });

  it('is made again, the same, by the backfill a deploy runs', async () => {
    const host = newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);

    await asFamily(token, 'post', `/bookings/${booking.id}/households`, {
      name: 'Karki family',
      invited: 2,
      phone: '',
      country: 'NP',
    }).expect(201);

    const before = await occasionOf(booking.id);

    await prisma.occasion.delete({ where: { id: booking.id } });
    expect(
      (await prisma.household.findMany({ where: { bookingId: booking.id } })).map(
        ({ occasionId }) => occasionId,
      ),
    ).toEqual([null]);

    await prisma.$executeRaw`SELECT mela_backfill_family_occasions()`;

    const after = await occasionOf(booking.id);

    expect(after).toMatchObject({ id: before?.id, kind: before?.kind, status: before?.status });
    expect(after?.members.map(({ role, phone }) => [role, phone])).toEqual(
      before?.members.map(({ role, phone }) => [role, phone]),
    );
    expect(
      (await prisma.household.findMany({ where: { bookingId: booking.id } })).map(
        ({ occasionId }) => occasionId,
      ),
    ).toEqual([booking.id]);
  });

  it('leaves a booked function’s day and place to the venue', async () => {
    const host = newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);
    const read = await http().get(`/v1/occasions/${booking.id}`).set(FAMILY_TOKEN_HEADER, token);

    expect((read.body as { venueBooked: boolean }).venueBooked).toBe(true);

    const moving = await http()
      .patch(`/v1/occasions/${booking.id}`)
      .set(FAMILY_TOKEN_HEADER, token)
      .send({ date: '2030-01-01' });

    expect([moving.status, (moving.body as { code: string }).code]).toEqual([
      409,
      'OCCASION_DAY_IS_VENUES',
    ]);
    await http()
      .patch(`/v1/occasions/${booking.id}`)
      .set(FAMILY_TOKEN_HEADER, token)
      .send({ budgetMinor: 80_000_000 })
      .expect(200);
  });
});

describe('a palace booking’s people (decision 1113)', () => {
  const liveMembers = async (id: string) =>
    (await occasionOf(id))?.members
      .filter(({ removedAt }) => removedAt === null)
      .map(({ role, phone }) => [role, phone]);

  it('moves the host onto a co-host’s number as the venue corrects it, and drops it once cleared', async () => {
    const host = newMobile();
    const delegate = newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);

    await asFamily(token, 'post', `/bookings/${booking.id}/delegates`, {
      name: 'Ram Mama',
      phone: delegate,
      country: 'NP',
      permissions: [],
    }).expect(201);
    await prisma.booking.update({
      where: { id: booking.id },
      data: { familyPhone: e164(delegate) },
    });
    expect(await liveMembers(booking.id)).toEqual([['HOST', e164(delegate)]]);

    await prisma.booking.update({ where: { id: booking.id }, data: { familyPhone: null } });
    expect(await liveMembers(booking.id)).toEqual([]);
  });

  it('keeps them on the family page, where the family trusts them', async () => {
    const host = newMobile();
    const delegate = newMobile();
    const booking = await heldFor(host);
    const token = await prove(host);

    await asFamily(token, 'post', `/bookings/${booking.id}/delegates`, {
      name: 'Sita Didi',
      phone: delegate,
      country: 'NP',
      permissions: [],
    }).expect(201);

    const adding = await http()
      .post(`/v1/occasions/${booking.id}/members`)
      .set(FAMILY_TOKEN_HEADER, token)
      .send({ name: 'Hari Dai', phone: newMobile(), country: 'NP', permissions: [] });
    const leaving = await http()
      .post(`/v1/occasions/${booking.id}/leave`)
      .set(FAMILY_TOKEN_HEADER, await prove(delegate));

    for (const refused of [adding, leaving]) {
      expect([refused.status, (refused.body as { code: string }).code]).toEqual([
        409,
        'MEMBERS_ON_FAMILY_PAGE',
      ]);
    }
  });
});
