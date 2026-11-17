import { randomUUID } from 'node:crypto';

import {
  auditListSchema,
  hallSchema,
  organizationSchema,
  problemSchema,
  shiftSchema,
  venueSetupSchema,
  type HallInput,
  type OrganizationRole,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

/**
 * A venue's halls, shifts, price card and terms (doc 22, P1b; decisions 671 to 674). Tested for
 * what money and tenancy depend on: another venue's halls are out of reach, a combined hall stands
 * only on this venue's single halls, roles get what doc 22 gives them, and only an organisation
 * that offers a venue has these routes at all.
 */
let app: INestApplication<App>;
let owner: Account;
let venueId: string;

const http = () => request(app.getHttpServer());
const venue = (organizationId: string, path = '') =>
  `/v1/organizations/${organizationId}/venue${path}`;
const read = (path: string, account = owner) => http().get(path).set('Cookie', account.cookie);
const send = (
  method: 'post' | 'patch' | 'put' | 'delete',
  path: string,
  body?: object,
  account = owner,
) => http()[method](path).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN).send(body);
const codeOf = (body: unknown) => problemSchema.parse(body).code;

const hall = (change: Partial<HallInput> = {}): HallInput => ({
  name: `Hall ${randomUUID().slice(0, 4)}`,
  seatedCapacity: 200,
  floatingCapacity: 300,
  partIds: [],
  rents: [],
  ...change,
});

async function createVenue(account: Account): Promise<string> {
  const response = await send(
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

  return organizationSchema.parse(response.body).id;
}

async function addHall(organizationId: string, change: Partial<HallInput> = {}, account = owner) {
  const response = await send(
    'post',
    venue(organizationId, '/halls'),
    hall(change),
    account,
  ).expect(201);

  return hallSchema.parse(response.body);
}

async function addShift(organizationId: string, startMinute: number, endMinute: number) {
  const response = await send('post', venue(organizationId, '/shifts'), {
    name: 'Evening',
    startMinute,
    endMinute,
  }).expect(201);

  return shiftSchema.parse(response.body);
}

const setupOf = async (organizationId: string, account = owner) =>
  venueSetupSchema.parse((await read(venue(organizationId), account).expect(200)).body);

beforeAll(async () => {
  app = await createHttpApp();
  owner = await createAccount(app);
  venueId = await createVenue(owner);
});

afterAll(async () => {
  await app.close();
});

describe('a venue’s setup', () => {
  it('starts empty, in the venue’s own currency', async () => {
    const newOwner = await createAccount(app);
    const empty = await createVenue(newOwner);

    expect(await setupOf(empty, newOwner)).toEqual({
      currency: 'NPR',
      halls: [],
      shifts: [],
      packages: [],
      addOns: [],
      peakPrices: [],
      terms: null,
    });
  });

  it('keeps halls with their rents, combined halls, packages, add-ons, peak prices and terms', async () => {
    const evening = await addShift(venueId, 17 * 60, 22 * 60);
    // An end before the start runs past midnight, so it is stored a day on.
    const late = await addShift(venueId, 18 * 60, 25 * 60);
    const a = await addHall(venueId, { rents: [{ shiftId: evening.id, amountMinor: 8_000_000 }] });
    const b = await addHall(venueId);
    const grand = await addHall(venueId, { seatedCapacity: 450, partIds: [a.id, b.id] });

    await send('post', venue(venueId, '/packages'), {
      name: 'Shubha',
      pricePerPlateMinor: 195_000,
      minimumPlates: 250,
      includesHall: true,
      menu: ['Welcome drink', 'Chicken choila, aloo sadeko'],
    }).expect(201);
    await send('post', venue(venueId, '/add-ons'), {
      name: 'Mocktail',
      priceMinor: 15_000,
      per: 'PLATE',
    }).expect(201);
    await send('post', venue(venueId, '/peak-prices'), {
      name: 'Mangsir and Magh',
      appliesTo: 'MONTHS',
      months: [8, 10],
      upliftBp: 1_500,
      minimumPlates: null,
    }).expect(201);
    await send('put', venue(venueId, '/terms'), {
      advanceBp: 3_000,
      balanceDueDays: 7,
      holdDays: 3,
      guaranteeDays: 3,
      cancellation: [
        { daysBefore: 60, keepBp: 1_000 },
        { daysBefore: 0, keepBp: 10_000 },
      ],
      notes: 'बाँकी रकम कार्यक्रमको सात दिनअघि।',
    }).expect(200);

    const setup = await setupOf(venueId);

    expect(setup.shifts.map(({ endMinute }) => endMinute)).toEqual(
      expect.arrayContaining([22 * 60, 25 * 60]),
    );
    expect(late.endMinute).toBe(1_500);
    expect(setup.halls.find(({ id }) => id === a.id)?.rents).toEqual([
      { shiftId: evening.id, amountMinor: 8_000_000 },
    ]);
    expect(setup.halls.find(({ id }) => id === grand.id)?.partIds.toSorted()).toEqual(
      [a.id, b.id].toSorted(),
    );
    expect(setup.packages).toContainEqual(
      expect.objectContaining({ name: 'Shubha', pricePerPlateMinor: 195_000 }),
    );
    expect(setup.addOns).toContainEqual(
      expect.objectContaining({ name: 'Mocktail', per: 'PLATE' }),
    );
    expect(setup.peakPrices).toContainEqual(expect.objectContaining({ months: [8, 10] }));
    expect(setup.terms).toMatchObject({
      advanceBp: 3_000,
      cancellation: [
        { daysBefore: 60, keepBp: 1_000 },
        { daysBefore: 0, keepBp: 10_000 },
      ],
    });
  });

  it('records each change in the audit log, by what it was and how', async () => {
    await addHall(venueId, { name: 'Garden' });

    const { items } = auditListSchema.parse(
      (await read(`/v1/organizations/${venueId}/audit-log?category=VENUE`).expect(200)).body,
    );

    expect(items[0]).toMatchObject({
      action: 'PRICE_CARD_CHANGED',
      targetLabel: 'Garden',
      after: { part: 'hall', change: 'added' },
    });
  });

  it('leaves out what was removed, and answers 404 for it after', async () => {
    const shift = await addShift(venueId, 600, 900);
    const garden = await addHall(venueId, { rents: [{ shiftId: shift.id, amountMinor: 100 }] });

    await send('delete', venue(venueId, `/halls/${garden.id}`)).expect(204);
    await send('delete', venue(venueId, `/shifts/${shift.id}`)).expect(204);

    const setup = await setupOf(venueId);

    expect(setup.halls.map(({ id }) => id)).not.toContain(garden.id);
    expect(setup.shifts.map(({ id }) => id)).not.toContain(shift.id);

    const again = await send('delete', venue(venueId, `/halls/${garden.id}`)).expect(404);

    expect(codeOf(again.body)).toBe('VENUE_ITEM_NOT_FOUND');
  });
});

describe('combining halls', () => {
  it('refuses a combined hall as a part, so a booking only ever blocks physical rooms', async () => {
    const a = await addHall(venueId);
    const b = await addHall(venueId);
    const grand = await addHall(venueId, { partIds: [a.id, b.id] });
    const c = await addHall(venueId);
    const response = await send(
      'post',
      venue(venueId, '/halls'),
      hall({ partIds: [grand.id, c.id] }),
    );

    expect([response.status, codeOf(response.body)]).toEqual([422, 'HALL_PART_COMBINED']);
  });

  it('keeps a hall that a combined hall stands on, until that one goes', async () => {
    const a = await addHall(venueId);
    const b = await addHall(venueId);
    const grand = await addHall(venueId, { partIds: [a.id, b.id] });
    const refused = await send('delete', venue(venueId, `/halls/${a.id}`)).expect(409);

    expect(codeOf(refused.body)).toBe('HALL_IN_COMBINATION');

    // Nor can it become a combined hall itself while it is a part.
    const combined = await send(
      'patch',
      venue(venueId, `/halls/${a.id}`),
      hall({ partIds: [b.id, (await addHall(venueId)).id] }),
    ).expect(409);

    expect(codeOf(combined.body)).toBe('HALL_IS_A_PART');

    await send('delete', venue(venueId, `/halls/${grand.id}`)).expect(204);
    await send('delete', venue(venueId, `/halls/${a.id}`)).expect(204);
  });

  it('needs two halls or more, and a rent only for the venue’s own shifts', async () => {
    const a = await addHall(venueId);
    const one = await send('post', venue(venueId, '/halls'), hall({ partIds: [a.id] })).expect(422);
    const rent = await send(
      'post',
      venue(venueId, '/halls'),
      hall({ rents: [{ shiftId: randomUUID(), amountMinor: 100 }] }),
    ).expect(422);

    expect(codeOf(one.body)).toBe('VALIDATION_FAILED');
    expect(codeOf(rent.body)).toBe('RENT_SHIFT_NOT_FOUND');
  });
});

describe('who may read and change it (decision 671)', () => {
  it.each<[OrganizationRole, number, number]>([
    ['admin', 200, 201],
    ['event_manager', 200, 403],
    ['finance', 200, 403],
    ['door_staff', 403, 403],
    ['seller', 403, 403],
  ])('%s reads with %i and adds a hall with %i', async (role, reads, writes) => {
    const member = await createAccount(app);

    await addMember(app, venueId, member, role);
    await read(venue(venueId), member).expect(reads);
    await send('post', venue(venueId, '/halls'), hall(), member).expect(writes);
  });
});

describe('tenancy', () => {
  it('keeps one venue’s halls, shifts and prices out of another’s reach', async () => {
    const theirs = await addHall(venueId);
    const shift = await addShift(venueId, 600, 900);
    const rival = await createAccount(app);
    const rivalVenue = await createVenue(rival);

    // Named by id through the rival's own organisation: as if it didn't exist.
    for (const path of [`/halls/${theirs.id}`, `/shifts/${shift.id}`]) {
      const response = await send('delete', venue(rivalVenue, path), undefined, rival).expect(404);

      expect(codeOf(response.body)).toBe('VENUE_ITEM_NOT_FOUND');
    }

    const mine = await addHall(rivalVenue, {}, rival);
    const combined = await send(
      'post',
      venue(rivalVenue, '/halls'),
      hall({ partIds: [mine.id, theirs.id] }),
      rival,
    ).expect(422);
    const rented = await send(
      'post',
      venue(rivalVenue, '/halls'),
      hall({ rents: [{ shiftId: shift.id, amountMinor: 1 }] }),
      rival,
    ).expect(422);

    expect(codeOf(combined.body)).toBe('HALL_PART_NOT_FOUND');
    expect(codeOf(rented.body)).toBe('RENT_SHIFT_NOT_FOUND');
    expect((await setupOf(rivalVenue, rival)).halls.map(({ id }) => id)).toEqual([mine.id]);
    await read(venue(venueId), rival).expect(404);
  });

  it('refuses every venue route to an organisation that sells only tickets', async () => {
    const organizer = await createAccount(app);
    const { id } = await createOrganization(app, organizer);
    const reading = await read(venue(id), organizer).expect(403);

    expect(codeOf(reading.body)).toBe('LINE_NOT_OFFERED');
    await send('post', venue(id, '/halls'), hall(), organizer).expect(403);
  });
});
