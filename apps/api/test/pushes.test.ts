import { randomUUID } from 'node:crypto';

import { deviceSchema, type RegisterDevice } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { MorningPushes } from '../src/modules/bookings/index.js';
import { PersonalPreferences } from '../src/modules/identity/index.js';
import {
  Pushes,
  PushTransport,
  type OutgoingPush,
  type PushOutcome,
} from '../src/modules/notifications/index.js';
import { DevicesRepository } from '../src/modules/notifications/infrastructure/devices.repository.js';
import { StaffPushesHandler } from '../src/modules/organizations/application/staff-pushes.handler.js';
import { MembersRepository } from '../src/modules/organizations/infrastructure/members.repository.js';
import { OrganizationsRepository } from '../src/modules/organizations/infrastructure/organizations.repository.js';
import { STAFF_PUSH_TOPIC } from '../src/modules/organizations/infrastructure/staff-pushes.js';

import {
  addMember,
  anyAddress,
  createAccount,
  DASHBOARD_ORIGIN,
  TEST_PASSWORD,
  type Account,
} from './support/accounts.js';
import { MoneyDesk, rupees } from './support/booking-money.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';
import { NO_REGISTRY } from './support/handlers.js';
import { BookingDesk, type Venue } from './support/venue-bookings.js';

/**
 * Push to Mela Business (decision 1001): the phones a person registers, which go with the session
 * that registered them, and the team's pushes, each to the roles that act on it, in each phone's
 * language, never to whoever caused it or switched it off.
 *
 * Its own database, because the morning's pushes look across every venue.
 */
let app: INestApplication<App>;
let dropDatabase: () => Promise<void>;
let owner: Account;
let venue: Venue;

const desk = new BookingDesk({ app: () => app, owner: () => owner, venue: () => venue });
const cash = new MoneyDesk(desk, () => venue);

/** Expo, as far as the handler can tell: what was sent, and which tokens it calls dead. */
class FakeExpo extends PushTransport {
  readonly name = 'EXPO';
  sent: OutgoingPush[] = [];
  readonly dead = new Set<string>();

  send(pushes: OutgoingPush[]): Promise<PushOutcome> {
    this.sent.push(...pushes);

    return Promise.resolve({
      deadTokens: pushes.map(({ to }) => to).filter((to) => this.dead.has(to)),
    });
  }
}

const expo = new FakeExpo();

const tokenOf = () => `ExponentPushToken[${randomUUID()}]`;

const register = (account: Account, device: Partial<RegisterDevice> = {}) =>
  request(app.getHttpServer())
    .post('/v1/me/devices')
    .set('Cookie', account.cookie)
    .set('Origin', DASHBOARD_ORIGIN)
    .send({ app: 'business', platform: 'ios', pushToken: tokenOf(), language: 'en', ...device });

const devicesOf = (account: Account) =>
  app.get(PrismaService).device.findMany({ where: { userId: account.id } });

/** The worker's handler, sending through the fake Expo. */
function handler(): StaffPushesHandler {
  const strict = { strict: false };

  return new StaffPushesHandler(
    NO_REGISTRY,
    app.get(OrganizationsRepository, strict),
    app.get(MembersRepository, strict),
    app.get(PersonalPreferences, strict),
    new Pushes(app.get(DevicesRepository, strict), expo, app.get(Clock)),
  );
}

/** Delivers the pushes waiting in the outbox, as the worker would, and says what reached Expo. */
async function deliver(): Promise<OutgoingPush[]> {
  const prisma = app.get(PrismaService);
  const events = await prisma.outboxEvent.findMany({
    where: { topic: STAFF_PUSH_TOPIC },
    orderBy: { createdAt: 'asc' },
  });

  await prisma.outboxEvent.deleteMany({ where: { id: { in: events.map(({ id }) => id) } } });
  expo.sent = [];

  for (const { payload } of events) {
    await handler().send(payload);
  }

  return expo.sent;
}

const to = (pushes: OutgoingPush[], account: Account) =>
  pushes.filter(({ data }) => data.userId === account.id);

/** The venue's team, each with a phone registered: who is pushed what depends on their role. */
let manager: Account;
let finance: Account;
let door: Account;

async function hireTeam(): Promise<void> {
  [manager, finance, door] = await Promise.all([
    createAccount(app),
    createAccount(app),
    createAccount(app),
  ]);
  await addMember(app, venue.id, manager, 'event_manager');
  await addMember(app, venue.id, finance, 'finance');
  await addMember(app, venue.id, door, 'door_staff');

  for (const account of [owner, manager, finance, door]) {
    await register(account).expect(200);
  }

  await deliver();
}

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('pushes');
  app = await createHttpApp();
  await assertOwnDatabase(app, 'pushes');
  owner = await createAccount(app);
  venue = await desk.createVenue(owner);
  await hireTeam();
});

afterAll(async () => {
  await app.close();
  await dropDatabase();
});

describe('your phones', () => {
  it('are registered from a signed-in session, and registering again only updates it', async () => {
    const person = await createAccount(app);
    const pushToken = tokenOf();

    const first = deviceSchema.parse((await register(person, { pushToken }).expect(200)).body);
    const again = deviceSchema.parse(
      (await register(person, { pushToken, language: 'ne' }).expect(200)).body,
    );

    expect(again.id).toBe(first.id);
    expect(await devicesOf(person)).toMatchObject([{ pushToken, language: 'ne', app: 'BUSINESS' }]);
  });

  it('take only an Expo token, and only from someone signed in', async () => {
    const person = await createAccount(app);

    await register(person, { pushToken: 'apns:0123456789abcdef' }).expect(422);
    await request(app.getHttpServer())
      .post('/v1/me/devices')
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ app: 'business', platform: 'ios', pushToken: tokenOf(), language: 'en' })
      .expect(401);
    expect(await devicesOf(person)).toEqual([]);
  });

  it('go with their session, so signing out stops the pushes', async () => {
    const person = await createAccount(app);

    await register(person).expect(200);
    await request(app.getHttpServer())
      .post('/v1/auth/sign-out')
      .set('Cookie', person.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .expect(200);

    expect(await devicesOf(person)).toEqual([]);
  });

  it('keep one row for a person on one phone, however often they sign in again', async () => {
    const person = await createAccount(app);
    const pushToken = tokenOf();
    const signedInAgain = await request(app.getHttpServer())
      .post('/v1/auth/sign-in/email')
      .set('X-Forwarded-For', anyAddress())
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ email: person.email, password: TEST_PASSWORD })
      .expect(200);
    const again = { ...person, cookie: signedInAgain.headers['set-cookie'] as unknown as string[] };

    await register(person, { pushToken }).expect(200);
    const latest = deviceSchema.parse((await register(again, { pushToken }).expect(200)).body);

    expect((await devicesOf(person)).map(({ id }) => id)).toEqual([latest.id]);
  });
});

describe('the team’s pushes', () => {
  it('tell whoever writes bookings of a new enquiry, but not whoever logged it', async () => {
    const booking = await desk.logEnquiry(venue.id);
    const pushes = await deliver();

    expect(to(pushes, manager)).toEqual([
      {
        to: expect.stringMatching(/^ExponentPushToken\[/) as string,
        title: 'New enquiry',
        body: `${booking.familyName} at Utsav Party Palace. Open it to call them back.`,
        data: { userId: manager.id, organizationId: venue.id, path: `/booking/${booking.id}` },
      },
    ]);
    expect(to(pushes, owner)).toEqual([]);
    expect(to(pushes, finance)).toEqual([]);
    expect(to(pushes, door)).toEqual([]);
  });

  it('are written in each phone’s language, and skip anyone who switched them off', async () => {
    const nepali = await createAccount(app);

    await addMember(app, venue.id, nepali, 'admin');
    await register(nepali, { language: 'ne' }).expect(200);
    await request(app.getHttpServer())
      .patch('/v1/me/preferences')
      .set('Cookie', manager.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ pushes: { NEW_ENQUIRY: false } })
      .expect(200);

    const booking = await desk.logEnquiry(venue.id);
    const pushes = await deliver();

    expect(to(pushes, nepali)).toMatchObject([
      {
        title: 'नयाँ सोधपुछ',
        body: `Utsav Party Palace मा ${booking.familyName} को सोधपुछ। फर्केर फोन गर्न खोल्नुहोस्।`,
      },
    ]);
    expect(to(pushes, manager)).toEqual([]);

    await request(app.getHttpServer())
      .patch('/v1/me/preferences')
      .set('Cookie', manager.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ pushes: { NEW_ENQUIRY: true } })
      .expect(200);
  });

  it('drop a token Expo says no longer reaches a phone', async () => {
    const [device] = await devicesOf(manager);

    expo.dead.add(device?.pushToken ?? '');
    await desk.logEnquiry(venue.id);
    await deliver();
    expo.dead.clear();

    expect(await devicesOf(manager)).toEqual([]);
    await register(manager).expect(200);
  });
});

describe('the team’s morning', () => {
  const at = (time: string) => new Date(`${dateInNepal(new Date())}T${time}:00+05:45`);

  afterEach(() => {
    vi.restoreAllMocks();
  });

  beforeEach(async () => {
    await deliver();
  });

  it('tell the team its functions today, and the cashier the families owing tomorrow', async () => {
    const today = dateInNepal(new Date());
    const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10);

    await desk.logEnquiry(venue.id, {
      slot: { hallId: venue.hallB, shiftId: venue.evening, date: today },
      then: 'HOLD',
    });
    const owing = await cash.heldBooking();
    const paid = await cash.heldBooking();

    for (const { id } of [owing, paid]) {
      await cash.schedule(id, { between: [{ dueOn: tomorrow, shareBp: 2_000 }] }).expect(200);
    }
    await cash.recorded(paid.id, { amountMinor: rupees(500_000), seen: true });
    await deliver();

    vi.spyOn(app.get(Clock), 'now').mockReturnValue(at('07:00'));
    await app.get(MorningPushes).send();
    const pushes = await deliver();

    expect(to(pushes, door)).toMatchObject([
      {
        title: 'Today’s functions',
        body: '1 function at Utsav Party Palace today. Open the sheets for the kitchen and the door.',
        data: { path: '/functions' },
      },
    ]);
    expect(to(pushes, finance)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: 'Payments due tomorrow',
          body: '1 family owes Utsav Party Palace an instalment tomorrow.',
          data: { userId: finance.id, organizationId: venue.id, path: '/money' },
        }),
      ]),
    );
    expect(to(pushes, manager).map(({ title }) => title)).toEqual(['Today’s functions']);
  });

  it('say nothing when the job runs late, the worker having been down at seven', async () => {
    vi.spyOn(app.get(Clock), 'now').mockReturnValue(at('12:30'));
    await app.get(MorningPushes).send();

    expect(await deliver()).toEqual([]);
  });
});
