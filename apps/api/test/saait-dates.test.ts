import { problemSchema, saaitDatesAddedSchema, saaitYearSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { SaaitDates } from '../src/modules/platform-settings/index.js';

import { createAccount, DASHBOARD_ORIGIN, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';

/**
 * Saait dates in the console (decisions 665 and 676): Mela's own list a year, which support reads,
 * only admins change, and the platform log records. The migration loads BS 2083's marriage dates,
 * so these tests write to 2084 and leave 2083 as every environment has it.
 */
let app: INestApplication<App>;
let dropDatabase: () => Promise<void>;
let admin: Account;
let support: Account;
let organiser: Account;

const as = (who: Account, method: 'get' | 'post', path: string) =>
  request(app.getHttpServer())
    [method](`/v1/platform/saait-dates${path}`)
    .set('Cookie', who.cookie)
    .set('Origin', DASHBOARD_ORIGIN);

const yearOf = async (who: Account, year: number) =>
  saaitYearSchema.parse((await as(who, 'get', `?year=${String(year)}`).expect(200)).body);

const logged = (action: string) =>
  app.get(PrismaService).platformAuditEntry.findMany({ where: { action } });

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('saait_dates');
  app = await createHttpApp();
  await assertOwnDatabase(app, 'saait_dates');

  const prisma = app.get(PrismaService);

  admin = await createAccount(app);
  support = await createAccount(app);
  organiser = await createAccount(app);
  await prisma.user.update({ where: { id: admin.id }, data: { platformRole: 'ADMIN' } });
  await prisma.user.update({ where: { id: support.id }, data: { platformRole: 'SUPPORT' } });
});

afterAll(async () => {
  await app.close();
  await dropDatabase();
});

describe('the list as it ships', () => {
  it('has BS 2083’s 41 marriage dates, Mangsir’s eight on the days the patro gives', async () => {
    const year = await yearOf(support, 2083);
    const mangsir = year.dates.filter(({ month }) => month === 8);

    expect(year.dates).toHaveLength(41);
    expect(year.dates.every(({ kind }) => kind === 'MARRIAGE')).toBe(true);
    expect(year.years).toContain(2083);
    expect(mangsir.map(({ day, date }) => [day, date])).toEqual([
      [9, '2026-11-25'],
      [10, '2026-11-26'],
      [16, '2026-12-02'],
      [17, '2026-12-03'],
      [19, '2026-12-05'],
      [24, '2026-12-10'],
      [25, '2026-12-11'],
      [26, '2026-12-12'],
    ]);
  });

  it('is the console’s alone: an organiser finds nothing, and nobody signed out reads it', async () => {
    // The console answers anyone who isn't staff as if it weren't there, as its other routes do.
    await as(organiser, 'get', '?year=2083').expect(404);
    await request(app.getHttpServer()).get('/v1/platform/saait-dates?year=2083').expect(401);
  });
});

describe('entering a year', () => {
  it('adds a month’s days at once, each on the AD day it falls on, and logs it once', async () => {
    const added = saaitDatesAddedSchema.parse(
      (
        await as(admin, 'post', '')
          .send({ kind: 'MARRIAGE', year: 2084, month: 8, days: [12, 3] })
          .expect(200)
      ).body,
    );

    expect(added.added).toBe(2);

    const year = await yearOf(admin, 2084);

    expect(year.dates.map(({ month, day }) => [month, day])).toEqual([
      [8, 3],
      [8, 12],
    ]);
    expect(year.years).toEqual([2083, 2084]);

    const [entry] = await logged('SAAIT_DATES_ADDED');

    expect(entry?.targetLabel).toBe('Mangsir 2084');
    expect(entry?.actorId).toBe(admin.id);
    expect(entry?.details).toMatchObject({ kind: 'MARRIAGE', days: '3, 12' });
  });

  it('leaves a day already on the list as it was, and counts only the new ones', async () => {
    const added = saaitDatesAddedSchema.parse(
      (
        await as(admin, 'post', '')
          .send({ kind: 'MARRIAGE', year: 2084, month: 8, days: [3, 4] })
          .expect(200)
      ).body,
    );

    expect(added.added).toBe(1);
  });

  it('keeps one day’s kinds apart, so a bratabandha day can also be a marriage day', async () => {
    await as(admin, 'post', '')
      .send({ kind: 'BRATABANDHA', year: 2084, month: 8, days: [3] })
      .expect(200);

    const days = (await yearOf(admin, 2084)).dates.filter(({ day }) => day === 3);

    expect(days.map(({ kind }) => kind).sort()).toEqual(['BRATABANDHA', 'MARRIAGE']);
    expect(new Set(days.map(({ date }) => date)).size).toBe(1);
  });

  it('refuses a day the month doesn’t have, and writes none of the others', async () => {
    // Mangsir 2083 has 29 days; the converter alone would read the 30th as 1 Poush.
    const refused = await as(admin, 'post', '')
      .send({ kind: 'PASNI', year: 2083, month: 8, days: [5, 30] })
      .expect(422);

    expect(problemSchema.parse(refused.body).code).toBe('SAAIT_DAY_NOT_IN_MONTH');
    expect((await yearOf(admin, 2083)).dates.some(({ kind }) => kind === 'PASNI')).toBe(false);
  });

  it('refuses support, and a year beyond the calendar', async () => {
    await as(support, 'post', '')
      .send({ kind: 'MARRIAGE', year: 2084, month: 9, days: [1] })
      .expect(403);
    await as(admin, 'post', '')
      .send({ kind: 'MARRIAGE', year: 2091, month: 1, days: [1] })
      .expect(422);
  });
});

describe('taking a date off', () => {
  it('asks why, removes that day and kind alone, and logs the reason', async () => {
    const before = await yearOf(admin, 2084);
    const day = before.dates.find(({ kind, day: number }) => kind === 'MARRIAGE' && number === 4);

    expect(day).toBeDefined();

    await as(admin, 'post', `/${day?.id ?? ''}/remove`)
      .send({ reason: 'x' })
      .expect(422);
    await as(support, 'post', `/${day?.id ?? ''}/remove`)
      .send({ reason: 'The patro corrected this day' })
      .expect(403);
    await as(admin, 'post', `/${day?.id ?? ''}/remove`)
      .send({ reason: 'The patro corrected this day' })
      .expect(204);
    await as(admin, 'post', `/${day?.id ?? ''}/remove`)
      .send({ reason: 'The patro corrected this day' })
      .expect(404);

    const after = await yearOf(admin, 2084);
    const [entry] = await logged('SAAIT_DATE_REMOVED');

    expect(after.dates).toHaveLength(before.dates.length - 1);
    expect(entry?.reason).toBe('The patro corrected this day');
    expect(entry?.targetLabel).toBe('4 Mangsir 2084');
  });
});

describe('reading a stretch of days, as a venue’s calendar will', () => {
  it('gives each saait day in the range with its kinds, and says the year is known', async () => {
    // Mangsir 2083 runs from 17 November to 15 December 2026.
    const { known, days } = await app.get(SaaitDates).between('2026-11-17', '2026-12-15');

    expect(known).toBe(true);
    expect([...days.keys()]).toEqual([
      '2026-11-25',
      '2026-11-26',
      '2026-12-02',
      '2026-12-03',
      '2026-12-05',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ]);
    expect(days.get('2026-11-25')).toEqual(['MARRIAGE']);
  });

  it('says a range is unknown when a BS year in it has no list yet', async () => {
    // Chaitra 2085 into Baisakh 2086, neither of which anyone has entered.
    const later = await app.get(SaaitDates).between('2029-03-20', '2029-04-20');

    expect(later.known).toBe(false);
    expect(later.days.size).toBe(0);
  });
});
