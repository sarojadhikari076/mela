import { publicEventListSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { SEARCHES_PER_SECOND } from '../src/modules/discovery/infrastructure/search-budget.js';

import { connectPayouts, createAccount, createOrganization } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';
import { createCity, createVenue, discoveryFixtures } from './support/discovery.js';

/**
 * Public search under load (decision 1062): a listing or search is kept for everyone for
 * `DISCOVERY_CACHE_SECONDS`, and text searches the cache doesn't hold share one budget a second,
 * past which search says it is busy and everything else carries on. The rest of the suite runs
 * with nothing kept, so this file turns it on.
 */
let app: INestApplication<App>;
let dropDatabase: () => Promise<void>;
let slug: string;

const list = (query: Record<string, string>) =>
  request(app.getHttpServer()).get('/v1/public/events').query(query);
const slugsOf = (body: unknown) =>
  publicEventListSchema.parse(body).items.map((event) => event.slug);

beforeAll(async () => {
  dropDatabase = await useOwnDatabase('discovery_load');
  app = await createHttpApp(undefined, undefined, { env: { DISCOVERY_CACHE_SECONDS: 30 } });
  await assertOwnDatabase(app, 'discovery_load');

  const owner = await createAccount(app);
  const organization = await createOrganization(app, owner);

  await connectPayouts(app, organization.id);

  const city = await createCity(app);
  const venue = await createVenue(app, 'Quillmere Hall', city.id);

  slug = (
    await discoveryFixtures(app, owner, organization.id).publish(
      { name: 'Quillmere Lantern Night' },
      { cityId: city.id, venueId: venue.id, artistIds: [] },
    )
  ).slug;
});

afterAll(async () => {
  await app.close();
  await dropDatabase();
});

describe('public search under load (decision 1062)', () => {
  it('answers a repeated search from what it kept, until the time is up', async () => {
    expect(slugsOf((await list({ q: 'Quillmere' }).expect(200)).body)).toContain(slug);

    await app.get(PrismaService).event.updateMany({ where: { slug }, data: { isListed: false } });

    expect(slugsOf((await list({ q: 'Quillmere' }).expect(200)).body)).toContain(slug);
  });

  it('says search is busy once a second’s budget is spent, and keeps answering what it kept', async () => {
    vi.spyOn(app.get(Clock), 'now').mockReturnValue(new Date('2027-03-01T09:00:00.500Z'));

    const words = Array.from(
      { length: SEARCHES_PER_SECOND + 5 },
      (_, at) => `nothing${String(at)}`,
    );
    const answers = await Promise.all(words.map((q) => list({ q })));
    const busy = answers.filter(({ status }) => status === 429);

    expect(busy.length).toBeGreaterThan(0);
    expect(answers.every(({ status }) => status === 200 || status === 429)).toBe(true);
    expect(busy[0]?.body).toMatchObject({ code: 'SEARCH_BUSY' });
    await list({ q: 'Quillmere' }).expect(200);

    vi.restoreAllMocks();
  });
});
