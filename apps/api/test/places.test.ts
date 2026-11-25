import { placesSchema, saaitFinderSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createHttpApp } from './support/create-http-app.js';

/**
 * What a family picks its function's day and place from (K1.1, decision 1107): the patro's saait
 * days for the kind, and MoFAGA's 753 local levels with their wards. Both public.
 */
let app: INestApplication<App>;

const door = { http: () => request(app.getHttpServer()) };

beforeAll(async () => {
  app = await createHttpApp();
});

afterAll(async () => {
  await app.close();
});

describe('the saait finder and the places (doc 24)', () => {
  it('finds a wedding’s days on the patro’s marriage list', async () => {
    const found = saaitFinderSchema.parse(
      (
        await door
          .http()
          .get('/v1/occasions/saait?kind=WEDDING&from=2026-11-20&to=2026-12-04')
          .expect(200)
      ).body,
    );

    expect(found.known).toBe(true);
    expect(found.dates).toEqual(
      expect.arrayContaining(['2026-11-25', '2026-11-26', '2026-12-02', '2026-12-03']),
    );
    expect(found.dates.every((date) => date >= '2026-11-20' && date <= '2026-12-04')).toBe(true);
  });

  it('knows a puja has no saait of its own, and refuses a stretch past a year', async () => {
    const puja = saaitFinderSchema.parse(
      (
        await door
          .http()
          .get('/v1/occasions/saait?kind=PUJA&from=2026-11-20&to=2026-12-04')
          .expect(200)
      ).body,
    );

    expect(puja).toEqual({ known: true, dates: [] });
    await door
      .http()
      .get('/v1/occasions/saait?kind=WEDDING&from=2026-01-01&to=2027-06-01')
      .expect(422);
  });

  it('serves Nepal’s 7 provinces, 77 districts and 753 local levels with 6,743 wards', async () => {
    const response = await door.http().get('/v1/places').expect(200);
    const places = placesSchema.parse(response.body);
    const kinds = Object.groupBy(places.localLevels, ({ kind }) => kind);

    expect(response.headers['cache-control']).toBe('public, max-age=86400');
    expect([places.provinces.length, places.districts.length, places.localLevels.length]).toEqual([
      7, 77, 753,
    ]);
    expect(places.localLevels.reduce((total, { wards }) => total + wards, 0)).toBe(6743);
    expect([
      kinds.METROPOLITAN?.length,
      kinds.SUB_METROPOLITAN?.length,
      kinds.MUNICIPALITY?.length,
      kinds.RURAL_MUNICIPALITY?.length,
    ]).toEqual([6, 11, 276, 460]);
    expect(places.localLevels.find(({ id }) => id === 307)).toEqual({
      id: 307,
      districtId: 27,
      kind: 'METROPOLITAN',
      nameEn: 'Kathmandu',
      nameNe: 'काठमाडौँ',
      wards: 32,
    });
  });
});
