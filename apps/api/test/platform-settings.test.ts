import { randomUUID } from 'node:crypto';

import {
  appVersionsAnswerSchema,
  platformAuditListSchema,
  platformSettingListSchema,
  problemSchema,
  publicFeesSchema,
} from '@mela/contracts';
import { FEE_SCHEDULES } from '@mela/pricing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { PlatformSettings } from '../src/modules/platform-settings/index.js';

import { createAccount, DASHBOARD_ORIGIN, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';

/**
 * Decision 490: settings are typed, cached in each process, dropped in every process when one
 * changes, and every change is in the platform log with a reason. A setting is global, so this file
 * has a database of its own: a fee it sets would otherwise reach every other file's checkouts.
 */
let app: INestApplication<App>;
let other: INestApplication<App>;
let dropDatabase: () => Promise<void>;
let admin: Account;
let support: Account;

const get = (account: Account, path: string) =>
  request(app.getHttpServer()).get(`/v1${path}`).set('Cookie', account.cookie);
const put = (account: Account, key: string, body: object) =>
  request(app.getHttpServer())
    .put(`/v1/platform/settings/${key}`)
    .set('Cookie', account.cookie)
    .set('Origin', DASHBOARD_ORIGIN)
    .send(body);
const publicFees = async (on = app) =>
  publicFeesSchema.parse(
    (await request(on.getHttpServer()).get('/v1/public/fees').expect(200)).body,
  );

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('platform_settings');
  app = await createHttpApp();
  await assertOwnDatabase(app, 'platform_settings');
  // A second process on the same database and Redis, as the worker or another API replica is.
  other = await createHttpApp();
  const prisma = app.get(PrismaService);

  admin = await createAccount(app);
  support = await createAccount(app);
  await prisma.user.update({ where: { id: admin.id }, data: { platformRole: 'ADMIN' } });
  await prisma.user.update({ where: { id: support.id }, data: { platformRole: 'SUPPORT' } });
});

afterAll(async () => {
  await Promise.all([app.close(), other.close()]);
  await dropDatabase();
});

describe('reading platform settings', () => {
  it('lists every setting at its default until someone changes it', async () => {
    const { items } = platformSettingListSchema.parse(
      (await get(support, '/platform/settings').expect(200)).body,
    );
    const hold = items.find(({ key }) => key === 'payouts.holdDaysNew');

    expect(hold).toMatchObject({ value: 7, default: 7, updatedAt: null, updatedByName: null });
    expect(items.find(({ key }) => key === 'tax.entertainmentRateBp')?.value).toBe(500);
    expect(items.find(({ key }) => key === 'limits.new')?.value).toMatchObject({ eventsLive: 3 });
  });

  it('quotes the code’s fees on the public pricing page until staff set their own', async () => {
    const { fees, sms } = await publicFees();

    expect(fees.find(({ currency }) => currency === 'GBP')).toEqual({
      currency: 'GBP',
      ...FEE_SCHEDULES.GBP,
    });
    expect(sms.find(({ currency }) => currency === 'NPR')).toEqual({
      currency: 'NPR',
      home: 1_000,
      abroad: 5_000,
    });
  });
});

describe('the apps’ minimum versions (decision 975)', () => {
  const minimum = async (on = app) =>
    appVersionsAnswerSchema.parse(
      (await request(on.getHttpServer()).get('/v1/app-versions').expect(200)).body,
    ).minimum;

  it('turns no app away until staff raise a minimum', async () => {
    expect(await minimum()).toEqual({ business: '0.0.0', mobile: '0.0.0' });
  });

  it('answers anyone, signed in or not', async () => {
    const response = await request(app.getHttpServer()).get('/v1/app-versions').expect(200);

    expect(response.headers['cache-control']).toBe('public, max-age=60');
  });

  it('serves what an admin sets, in every process, and refuses what isn’t a store version', async () => {
    await put(admin, 'apps.minimumVersions', {
      value: { business: '1.2', mobile: '0.0.0' },
      reason: 'A version with two parts',
    }).expect(422);
    await put(admin, 'apps.minimumVersions', {
      value: { business: '0.2.0', mobile: '0.0.0' },
      reason: 'The bookings answer changed shape',
    }).expect(204);

    expect(await minimum()).toEqual({ business: '0.2.0', mobile: '0.0.0' });
    await expect.poll(async () => (await minimum(other)).business).toBe('0.2.0');

    await put(admin, 'apps.minimumVersions', {
      value: { business: '0.0.0', mobile: '0.0.0' },
      reason: 'Back to turning no one away',
    }).expect(204);
  });
});

describe('changing platform settings', () => {
  it('lets only an admin change a setting', async () => {
    await put(support, 'payouts.holdDaysNew', {
      value: 10,
      reason: 'Testing who may do this',
    }).expect(403);
  });

  it('answers a key that isn’t a setting as if it weren’t there', async () => {
    await put(admin, 'fees.everything', { value: 1, reason: 'There is no such setting' }).expect(
      404,
    );
  });

  it('checks the value against its key’s own schema, field by field', async () => {
    const response = await put(admin, 'fees.schedules', {
      value: { NPR: { percentBp: 20_000, fixedMinor: 0, capMinor: 100 } },
      reason: 'A rate above one hundred percent',
    }).expect(422);
    const problem = problemSchema.parse(response.body);

    expect(problem.code).toBe('VALIDATION_FAILED');
    expect(JSON.stringify(problem.meta)).toContain('value.NPR.percentBp');
  });

  it('refuses a limit above its hard ceiling, so a setting can only lower one', async () => {
    const response = await put(admin, 'limits.standard', {
      value: { ...FULL_LIMITS, eventsLive: 100_000 },
      reason: 'More live events than the code allows',
    }).expect(422);

    expect(JSON.stringify(problemSchema.parse(response.body).meta)).toContain('value.eventsLive');
  });

  it('asks why', async () => {
    await put(admin, 'payouts.holdDaysNew', { value: 10 }).expect(422);
    await put(admin, 'payouts.holdDaysNew', { value: 10, reason: 'Why' }).expect(422);
  });

  it('changes it, logs what it was and why, and every process reads the new value', async () => {
    // Both processes have it cached before the change.
    expect(
      (await publicFees(other)).fees.find(({ currency }) => currency === 'NPR')?.percentBp,
    ).toBe(500);

    await put(admin, 'fees.schedules', {
      value: { NPR: { percentBp: 450, fixedMinor: 0, capMinor: 90_000 } },
      reason: 'The wallets lowered their rate',
    }).expect(204);

    expect((await publicFees()).fees.find(({ currency }) => currency === 'NPR')).toEqual({
      currency: 'NPR',
      percentBp: 450,
      fixedMinor: 0,
      capMinor: 90_000,
    });
    // The other process hears it over Redis rather than waiting out its cache.
    await expect
      .poll(async () => (await publicFees(other)).fees.find(({ currency }) => currency === 'NPR'))
      .toMatchObject({ percentBp: 450 });

    const log = platformAuditListSchema.parse(
      (await get(support, '/platform/audit-log?q=wallets').expect(200)).body,
    );

    expect(log.items[0]).toMatchObject({
      action: 'PLATFORM_SETTING_CHANGED',
      targetType: 'SYSTEM',
      targetId: 'fees.schedules',
      reason: 'The wallets lowered their rate',
      details: {
        'fees.schedules': '{} → {"NPR":{"capMinor":90000,"fixedMinor":0,"percentBp":450}}',
      },
    });
  });

  it('logs nothing when a change changes nothing', async () => {
    const before = await app.get(PrismaService).platformAuditEntry.count();

    await put(admin, 'fees.schedules', {
      value: { NPR: { percentBp: 450, fixedMinor: 0, capMinor: 90_000 } },
      reason: 'Saving the same thing again',
    }).expect(204);

    expect(await app.get(PrismaService).platformAuditEntry.count()).toBe(before);
  });

  it('switches a feature off for every organisation from one setting (decision 498)', async () => {
    const { FeatureGate } = await import('../src/modules/platform-settings/index.js');
    const gate = app.get(FeatureGate, { strict: false });
    const anyOrganization = randomUUID();

    await put(admin, 'features', {
      value: { attendeeReports: false },
      reason: 'Pausing attendee reports everywhere',
    }).expect(204);

    expect(await gate.featuresFor(anyOrganization)).toMatchObject({
      attendeeReports: false,
      sms: true,
    });
  });

  it('falls back to the default for a stored value that no longer parses', async () => {
    await app.get(PrismaService).platformSetting.update({
      where: { key: 'fees.schedules' },
      data: { value: { NPR: { percentBp: 'lots' } } },
    });

    const settings = app.get(PlatformSettings, { strict: false });

    expect((await settings.describe()).find(({ key }) => key === 'fees.schedules')?.value).toEqual(
      {},
    );
  });
});

const FULL_LIMITS = {
  eventsLive: 100,
  eventsTotal: 2_000,
  ticketTypesPerEvent: 150,
  teamMembers: 100,
  guestEmailsPerDay: 5_000,
  smsPerDay: 2_000,
  imagesPerEvent: 100,
  boxOfficeSellers: 50,
};
