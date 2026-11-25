import {
  buyerDataExportSchema,
  MAX_PLANNING_OCCASIONS,
  OCCASION_PERMISSIONS,
  ceremonySchema,
  occasionListSchema,
  occasionSchema,
  type Occasion,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { lookupCodeHandlers, occasionCodeHandler } from './support/handlers.js';
import { OccasionDoor } from './support/occasion-door.js';

/**
 * K1.1 (doc 24, ADR 0013 as amended by decision 1105; decision 1107): a family with no booking
 * anywhere proves its number, starts a function with its kind's ceremonies, and changes it, all
 * with the family's proof; places come from MoFAGA's list.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let sms: FakeSms;
let handler: ReturnType<typeof occasionCodeHandler>;
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => handler });
const { codeOf } = door;

/** Budhanilkantha Municipality, Kathmandu, which has 13 wards. */
const BUDHANILKANTHA = 316;

const bratabandha = (date: string) => ({
  kind: 'BRATABANDHA',
  title: 'Aarav’s bratabandha',
  date,
  setting: 'HOME',
  place: { localLevelId: BUDHANILKANTHA, ward: 4 },
  guestEstimate: 300,
});

async function start(token: string, body: object): Promise<Occasion> {
  return occasionSchema.parse((await door.as(token).send('post', '', body).expect(201)).body);
}

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  prisma = app.get(PrismaService);
  handler = occasionCodeHandler(app, fakeEmails().sender, sms.sender);
});

afterAll(async () => {
  await app.close();
});

describe('proving a number to start a function (decision 1107)', () => {
  it('texts a Nepali mobile no booking knows a family code that opens its functions', async () => {
    const token = await door.prove();
    const list = occasionListSchema.parse((await door.as(token).get().expect(200)).body);

    expect(list.occasions).toEqual([]);
  });

  it('texts no number abroad, and answers the same', async () => {
    const before = sms.sent.length;

    await door
      .http()
      .post('/v1/occasions/codes')
      .send({ phone: '07911123456', country: 'GB' })
      .expect(202);

    const queued = await prisma.outboxEvent.findFirstOrThrow({
      where: {
        topic: 'occasion_code.requested',
        payload: { path: ['phone'], equals: '+447911123456' },
      },
      orderBy: { id: 'desc' },
    });

    await handler.handle(queued.payload);

    expect(sms.sent.length).toBe(before);
  });

  it('asks for a proof on every function route that needs one', async () => {
    await door.http().get('/v1/occasions').expect(401);
    await door
      .http()
      .post('/v1/occasions')
      .send(bratabandha(door.dayFromNow(30)))
      .expect(401);
  });
});

describe('starting a function (K1.1)', () => {
  let token: string;

  beforeAll(async () => {
    token = await door.prove();
  });

  it('makes the caller its host, with the kind’s ceremonies dated from its day', async () => {
    const day = door.dayFromNow(40);
    const occasion = await start(token, bratabandha(day));

    expect(occasion).toMatchObject({
      kind: 'BRATABANDHA',
      title: 'Aarav’s bratabandha',
      status: 'PLANNING',
      date: day,
      setting: 'HOME',
      place: { localLevelId: BUDHANILKANTHA, ward: 4 },
      guestEstimate: 300,
      budgetMinor: null,
      currency: 'NPR',
      access: { role: 'HOST', name: '', permissions: [...OCCASION_PERMISSIONS] },
    });
    expect(occasion.ceremonies.map(({ kind, date }) => [kind, date])).toEqual([
      ['BRATABANDHA', day],
      ['FEAST', day],
    ]);

    const host = await prisma.occasionMember.findMany({ where: { occasionId: occasion.id } });

    expect(host.map(({ role, removedAt }) => [role, removedAt])).toEqual([['HOST', null]]);
  });

  it('lists the number’s functions, the soonest first and one with no day after', async () => {
    const own = await door.prove();
    const later = await start(own, { ...bratabandha(door.dayFromNow(90)), title: 'Later' });
    const sooner = await start(own, { ...bratabandha(door.dayFromNow(10)), title: 'Sooner' });
    const undated = await start(own, { kind: 'PASNI', setting: 'UNDECIDED' });
    const list = occasionListSchema.parse((await door.as(own).get().expect(200)).body);

    expect(list.occasions.map(({ id }) => id)).toEqual([sooner.id, later.id, undated.id]);
  });

  it('keeps a budget past the Rs 2.14 crore a 32-bit integer of paisa holds', async () => {
    const fiveCrore = 5 * 10_000_000 * 100;
    const wedding = await start(token, {
      kind: 'WEDDING',
      date: door.dayFromNow(120),
      setting: 'VENUE',
      budgetMinor: fiveCrore,
    });

    expect(wedding.budgetMinor).toBe(fiveCrore);
    expect(wedding.ceremonies.map(({ kind }) => kind)).toEqual([
      'TILAK',
      'MEHENDI',
      'JANTI',
      'WEDDING',
      'RECEPTION',
    ]);
  });

  it('refuses a day already gone, a place not on the list, and a home with no place', async () => {
    const past = await door.as(token).send('post', '', bratabandha(door.dayFromNow(-1)));

    expect([past.status, codeOf(past.body)]).toEqual([422, 'OCCASION_DATE_PASSED']);

    const nowhere = await door.as(token).send('post', '', {
      ...bratabandha(door.dayFromNow(20)),
      place: { localLevelId: 999, ward: null },
    });

    expect([nowhere.status, codeOf(nowhere.body)]).toEqual([422, 'PLACE_NOT_FOUND']);

    const wardNotThere = await door.as(token).send('post', '', {
      ...bratabandha(door.dayFromNow(20)),
      place: { localLevelId: BUDHANILKANTHA, ward: 14 },
    });

    expect([wardNotThere.status, codeOf(wardNotThere.body)]).toEqual([422, 'PLACE_NOT_FOUND']);
    await door
      .as(token)
      .send('post', '', { ...bratabandha(door.dayFromNow(20)), place: null })
      .expect(422);
  });

  it(`plans ${String(MAX_PLANNING_OCCASIONS)} functions at once at most`, async () => {
    const busy = await door.prove();

    for (let started = 0; started < MAX_PLANNING_OCCASIONS; started += 1) {
      await start(busy, { kind: 'PUJA', setting: 'UNDECIDED' });
    }

    const one = await door.as(busy).send('post', '', { kind: 'PUJA', setting: 'UNDECIDED' });

    expect([one.status, codeOf(one.body)]).toEqual([422, 'OCCASION_LIMIT']);
  });
});

describe('changing a function', () => {
  let token: string;
  let occasion: Occasion;

  beforeAll(async () => {
    token = await door.prove();
    occasion = await start(token, {
      kind: 'WEDDING',
      date: door.dayFromNow(60),
      setting: 'UNDECIDED',
    });
  });

  const path = () => `/${occasion.id}`;

  it('moves every ceremony with the function’s day', async () => {
    const day = door.dayFromNow(75);
    const moved = occasionSchema.parse(
      (await door.as(token).send('patch', path(), { date: day, title: 'Sita and Ram' }).expect(200))
        .body,
    );

    expect(moved.title).toBe('Sita and Ram');
    expect(moved.ceremonies.map(({ kind, date }) => [kind, date])).toEqual([
      ['TILAK', door.dayFromNow(73)],
      ['MEHENDI', door.dayFromNow(74)],
      ['JANTI', day],
      ['WEDDING', day],
      ['RECEPTION', door.dayFromNow(76)],
    ]);
  });

  it('asks where the home is when the function moves home', async () => {
    const home = await door.as(token).send('patch', path(), { setting: 'HOME' });

    expect([home.status, codeOf(home.body)]).toEqual([422, 'OCCASION_PLACE_REQUIRED']);

    await door
      .as(token)
      .send('patch', path(), { setting: 'HOME', place: { localLevelId: 331, ward: null } })
      .expect(200);
  });

  it('adds, changes and removes the family’s own ceremonies', async () => {
    const added = ceremonySchema.parse(
      (
        await door
          .as(token)
          .send('post', `${path()}/ceremonies`, {
            kind: 'OTHER',
            name: 'Swayambar',
            startMinute: 600,
            endMinute: 720,
          })
          .expect(201)
      ).body,
    );

    expect(added).toMatchObject({ kind: 'OTHER', name: 'Swayambar', date: null });

    const changed = ceremonySchema.parse(
      (
        await door
          .as(token)
          .send('patch', `${path()}/ceremonies/${added.id}`, {
            kind: 'OTHER',
            name: 'Swayambar',
            place: 'Ward 3 community hall',
          })
          .expect(200)
      ).body,
    );

    expect(changed.place).toBe('Ward 3 community hall');

    await door.as(token).send('delete', `${path()}/ceremonies/${added.id}`).expect(204);
    await door.as(token).send('delete', `${path()}/ceremonies/${added.id}`).expect(404);
  });

  it('finds no other function’s ceremony through this one', async () => {
    const other = await start(await door.prove(), { kind: 'PASNI', setting: 'UNDECIDED' });
    const [theirs] = other.ceremonies;
    const response = await door
      .as(token)
      .send('delete', `${path()}/ceremonies/${theirs?.id ?? ''}`);

    expect([response.status, codeOf(response.body)]).toEqual([404, 'CEREMONY_NOT_FOUND']);
  });

  it('cancels, and then changes nothing', async () => {
    const cancelled = occasionSchema.parse(
      (await door.as(token).send('post', `${path()}/cancel`).expect(200)).body,
    );

    expect(cancelled.status).toBe('CANCELLED');

    const change = await door.as(token).send('patch', path(), { title: 'Again' });

    expect([change.status, codeOf(change.body)]).toEqual([409, 'OCCASION_NOT_PLANNING']);
  });
});

describe('a host’s own data (ADR 0013)', () => {
  it('lists the number’s functions in its export, and its erasure takes them', async () => {
    const mobile = door.newMobile();
    const phone = `+977${mobile}`;
    const occasion = await start(await door.prove(mobile), bratabandha(door.dayFromNow(50)));
    const { buyerData } = lookupCodeHandlers(app, fakeEmails().sender, sms.sender);
    const codeFor = async (purpose: 'access' | 'erasure') => {
      await buyerData.handle({ phone, purpose });

      return sms.codeFor(mobile) ?? '';
    };
    const exported = buyerDataExportSchema.parse(
      (
        await door
          .http()
          .post('/v1/buyer-data/export')
          .send({ phone: mobile, country: 'NP', code: await codeFor('access') })
          .expect(200)
      ).body,
    );

    expect(exported.occasions).toEqual([
      expect.objectContaining({
        role: 'HOST',
        kind: 'BRATABANDHA',
        title: 'Aarav’s bratabandha',
        ceremonies: [
          { kind: 'BRATABANDHA', name: '', date: occasion.date },
          { kind: 'FEAST', name: '', date: occasion.date },
        ],
      }),
    ]);

    await door
      .http()
      .post('/v1/buyer-data/erasure')
      .send({ phone: mobile, country: 'NP', code: await codeFor('erasure') })
      .expect(200);

    expect(await prisma.occasion.findUnique({ where: { id: occasion.id } })).toBeNull();
    expect(await prisma.occasionMember.count({ where: { phone } })).toBe(0);
  });
});
