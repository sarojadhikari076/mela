import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { DomainError } from '#core/errors/domain-error.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import {
  HOLD_DURATION_MS,
  HOLD_EXPIRED_TOPIC,
  HoldsService,
} from '../src/modules/inventory/index.js';

import { createAccount, createOrganization } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';

const SIXTEEN_MINUTES_MS = 16 * 60 * 1_000;

describe('inventory holds', () => {
  let app: INestApplication<App>;
  let dropDatabase: () => Promise<void>;
  let organizationId: string;
  let eventId: string;

  const db = () => app.get(PrismaService);

  const asTenant = <Result>(tenantId: string, work: () => Promise<Result>) =>
    app.get(ClsService).run(async () => {
      app.get(TenantContext).enter(tenantId);

      return await work();
    });

  const place = (items: { poolId: string; quantity: number }[], checkoutId = randomUUID()) =>
    asTenant(organizationId, () => app.get(HoldsService).place({ eventId, checkoutId, items }));

  const placeOutcome = (items: { poolId: string; quantity: number }[]) =>
    place(items).then(
      () => 'held',
      (error: unknown) => (error instanceof DomainError ? error.code : String(error)),
    );

  const release = (checkoutId: string) =>
    asTenant(organizationId, () => app.get(HoldsService).release(checkoutId));

  const expireDue = () => app.get(HoldsService).expireDue();

  async function createEvent(tenantId: string): Promise<string> {
    const { id } = await db().event.create({
      data: {
        organizationId: tenantId,
        name: 'Holds',
        slug: `holds-${randomUUID()}`,
        currency: 'GBP',
        description: '',
        venueName: 'Venue',
        venueAddress: 'Address',
        city: 'City',
        timezone: 'Europe/London',
      },
    });

    return id;
  }

  async function createPool(capacity: number, event = eventId, tenantId = organizationId) {
    const { id } = await db().inventoryPool.create({
      data: { organizationId: tenantId, eventId: event, name: 'Pool', capacity },
    });

    return id;
  }

  const counts = (id: string) =>
    db().inventoryPool.findUniqueOrThrow({
      where: { id },
      select: { held: true, sold: true },
    });

  function jumpAhead(milliseconds: number) {
    const now = Date.now() + milliseconds;

    vi.spyOn(app.get(Clock), 'now').mockReturnValue(new Date(now));
  }

  beforeAll(async () => {
    // This file drives a global sweep with a mocked clock, so it gets a database of its
    // own rather than expiring other files' live rows. See `support/database.ts`.
    dropDatabase = await useOwnDatabase('holds');
    app = await createHttpApp();
    await assertOwnDatabase(app, 'holds');
    organizationId = (await createOrganization(app, await createAccount(app))).id;
    eventId = await createEvent(organizationId);
  });

  afterAll(async () => {
    await app.close();
    await dropDatabase();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('under contention', () => {
    it('gives 100 buyers exactly 1 place for the last ticket', async () => {
      const poolId = await createPool(1);
      const outcomes = await Promise.all(
        Array.from({ length: 100 }, () => placeOutcome([{ poolId, quantity: 1 }])),
      );

      expect(outcomes.filter((outcome) => outcome === 'held')).toHaveLength(1);
      expect(outcomes.filter((outcome) => outcome === 'INSUFFICIENT_CAPACITY')).toHaveLength(99);
      await expect(counts(poolId)).resolves.toEqual({ held: 1, sold: 0 });
    });

    it('stops at capacity, however many ask at once', async () => {
      const poolId = await createPool(10);
      const outcomes = await Promise.all(
        Array.from({ length: 100 }, () => placeOutcome([{ poolId, quantity: 1 }])),
      );

      expect(outcomes.filter((outcome) => outcome === 'held')).toHaveLength(10);
      await expect(counts(poolId)).resolves.toEqual({ held: 10, sold: 0 });
    });

    it('counts what is already sold', async () => {
      const poolId = await createPool(5);

      await db().inventoryPool.update({ where: { id: poolId }, data: { sold: 4 } });

      await expect(placeOutcome([{ poolId, quantity: 2 }])).resolves.toBe('INSUFFICIENT_CAPACITY');
      await expect(placeOutcome([{ poolId, quantity: 1 }])).resolves.toBe('held');
    });

    it('survives baskets that name the same pools in opposite orders', async () => {
      const first = await createPool(50);
      const second = await createPool(50);
      const outcomes = await Promise.all(
        Array.from({ length: 60 }, (_, index) =>
          placeOutcome(
            index % 2 === 0
              ? [
                  { poolId: first, quantity: 1 },
                  { poolId: second, quantity: 1 },
                ]
              : [
                  { poolId: second, quantity: 1 },
                  { poolId: first, quantity: 1 },
                ],
          ),
        ),
      );

      // Any other outcome here, such as a deadlock error, fails this test.
      expect(outcomes.filter((outcome) => outcome === 'held')).toHaveLength(50);
      expect(outcomes.filter((outcome) => outcome === 'INSUFFICIENT_CAPACITY')).toHaveLength(10);
      await expect(counts(first)).resolves.toEqual({ held: 50, sold: 0 });
      await expect(counts(second)).resolves.toEqual({ held: 50, sold: 0 });
    });
  });

  describe('all or nothing', () => {
    it('holds nothing when one pool in the basket is full', async () => {
      const site = await createPool(100);
      const camping = await createPool(1);

      await place([{ poolId: camping, quantity: 1 }]);

      await expect(
        placeOutcome([
          { poolId: site, quantity: 2 },
          { poolId: camping, quantity: 1 },
        ]),
      ).resolves.toBe('INSUFFICIENT_CAPACITY');

      await expect(counts(site)).resolves.toEqual({ held: 0, sold: 0 });
      await expect(db().hold.count({ where: { poolId: site } })).resolves.toBe(0);
    });

    it('adds up a basket that names a pool twice', async () => {
      const poolId = await createPool(3);

      await expect(
        placeOutcome([
          { poolId, quantity: 2 },
          { poolId, quantity: 2 },
        ]),
      ).resolves.toBe('INSUFFICIENT_CAPACITY');

      const checkoutId = randomUUID();

      await place(
        [
          { poolId, quantity: 1 },
          { poolId, quantity: 2 },
        ],
        checkoutId,
      );

      await expect(db().hold.findMany({ where: { checkoutId } })).resolves.toMatchObject([
        { quantity: 3 },
      ]);
    });

    it('says what is left', async () => {
      const poolId = await createPool(2);

      await place([{ poolId, quantity: 1 }]);

      await expect(place([{ poolId, quantity: 2 }])).rejects.toMatchObject({
        code: 'INSUFFICIENT_CAPACITY',
        status: 409,
        meta: { poolId, available: 1 },
      });
    });
  });

  describe('rules', () => {
    it('lasts 15 minutes', async () => {
      const now = new Date('2027-01-01T12:00:00.000Z');
      const poolId = await createPool(1);

      vi.spyOn(app.get(Clock), 'now').mockReturnValue(now);

      const { expiresAt } = await place([{ poolId, quantity: 1 }]);

      expect(HOLD_DURATION_MS).toBe(15 * 60 * 1_000);
      expect(expiresAt.getTime() - now.getTime()).toBe(HOLD_DURATION_MS);
    });

    it.each([
      ['zero', 0],
      ['a negative quantity', -1],
      ['a fraction', 1.5],
    ])('refuses %s', async (_case, quantity) => {
      const poolId = await createPool(5);

      await expect(place([{ poolId, quantity }])).rejects.toThrow(RangeError);
      await expect(counts(poolId)).resolves.toEqual({ held: 0, sold: 0 });
    });

    it('refuses an empty basket', async () => {
      await expect(place([])).rejects.toThrow(RangeError);
    });

    it('refuses a second hold for the same checkout, leaving the first alone', async () => {
      const poolId = await createPool(10);
      const checkoutId = randomUUID();

      await place([{ poolId, quantity: 2 }], checkoutId);

      await expect(place([{ poolId, quantity: 2 }], checkoutId)).rejects.toMatchObject({
        code: 'HOLD_ALREADY_ACTIVE',
      });
      await expect(counts(poolId)).resolves.toEqual({ held: 2, sold: 0 });
    });

    it('refuses a zero quantity at the database', async () => {
      const poolId = await createPool(1);

      await expect(
        db().hold.create({
          data: {
            organizationId,
            eventId,
            poolId,
            checkoutId: randomUUID(),
            quantity: 0,
            expiresAt: new Date(),
          },
        }),
      ).rejects.toThrow();
    });
  });

  describe('across events and tenants', () => {
    it("refuses a pool from another of the organization's events", async () => {
      const otherEvent = await createEvent(organizationId);
      const poolId = await createPool(5, otherEvent);

      await expect(placeOutcome([{ poolId, quantity: 1 }])).resolves.toBe('POOL_NOT_IN_EVENT');
      await expect(counts(poolId)).resolves.toEqual({ held: 0, sold: 0 });
    });

    it("can't hold another organization's capacity", async () => {
      const otherOrganization = (await createOrganization(app, await createAccount(app))).id;
      const otherEvent = await createEvent(otherOrganization);
      const poolId = await createPool(5, otherEvent, otherOrganization);

      await expect(placeOutcome([{ poolId, quantity: 1 }])).resolves.toBe('POOL_NOT_IN_EVENT');
      await expect(counts(poolId)).resolves.toEqual({ held: 0, sold: 0 });
    });

    it("can't release another organization's hold", async () => {
      const poolId = await createPool(5);
      const checkoutId = randomUUID();
      const otherOrganization = (await createOrganization(app, await createAccount(app))).id;

      await place([{ poolId, quantity: 2 }], checkoutId);
      await asTenant(otherOrganization, () => app.get(HoldsService).release(checkoutId));

      await expect(counts(poolId)).resolves.toEqual({ held: 2, sold: 0 });
    });
  });

  describe('releasing', () => {
    it('returns the capacity for someone else', async () => {
      const poolId = await createPool(1);
      const checkoutId = randomUUID();

      await place([{ poolId, quantity: 1 }], checkoutId);
      await release(checkoutId);

      await expect(counts(poolId)).resolves.toEqual({ held: 0, sold: 0 });
      await expect(placeOutcome([{ poolId, quantity: 1 }])).resolves.toBe('held');
    });

    it('gives capacity back only once, however often it is called', async () => {
      const poolId = await createPool(10);
      const checkoutId = randomUUID();

      await place([{ poolId, quantity: 3 }], checkoutId);
      await place([{ poolId, quantity: 2 }]);

      await Promise.all(Array.from({ length: 20 }, () => release(checkoutId)));
      await release(checkoutId);

      await expect(counts(poolId)).resolves.toEqual({ held: 2, sold: 0 });
    });

    it('lets the same checkout hold again afterwards', async () => {
      const poolId = await createPool(1);
      const checkoutId = randomUUID();

      await place([{ poolId, quantity: 1 }], checkoutId);
      await release(checkoutId);
      await place([{ poolId, quantity: 1 }], checkoutId);

      await expect(counts(poolId)).resolves.toEqual({ held: 1, sold: 0 });
    });
  });

  describe('converting', () => {
    const convert = (checkoutId: string) =>
      asTenant(organizationId, () =>
        db().$transaction((transaction) => app.get(HoldsService).convert(transaction, checkoutId)),
      );

    it('turns a held place into a sold one', async () => {
      const poolId = await createPool(2);
      const checkoutId = randomUUID();

      await place([{ poolId, quantity: 2 }], checkoutId);
      await convert(checkoutId);

      await expect(counts(poolId)).resolves.toEqual({ held: 0, sold: 2 });
    });

    it('refuses a checkout that holds nothing, and sells nothing (decision 564)', async () => {
      const poolId = await createPool(2);

      // A checkout whose process stopped before its hold was placed has no hold rows at all.
      await expect(convert(randomUUID())).rejects.toMatchObject({ code: 'INSUFFICIENT_CAPACITY' });
      await expect(counts(poolId)).resolves.toEqual({ held: 0, sold: 0 });
    });
  });

  describe('expiring', () => {
    it('leaves a hold alone before it expires', async () => {
      const poolId = await createPool(5);

      await place([{ poolId, quantity: 2 }]);
      await expireDue();

      await expect(counts(poolId)).resolves.toEqual({ held: 2, sold: 0 });
    });

    it('releases a hold after it expires, and only once', async () => {
      const poolId = await createPool(5);
      const checkoutId = randomUUID();

      await place([{ poolId, quantity: 2 }], checkoutId);
      jumpAhead(SIXTEEN_MINUTES_MS);

      await expireDue();
      await expireDue();

      await expect(counts(poolId)).resolves.toEqual({ held: 0, sold: 0 });
      await expect(db().hold.findMany({ where: { checkoutId } })).resolves.toMatchObject([
        { status: 'EXPIRED' },
      ]);
    });

    it('never gives capacity back twice when sweepers overlap', async () => {
      const poolId = await createPool(50);

      for (let index = 0; index < 20; index += 1) {
        await place([{ poolId, quantity: 1 }]);
      }

      jumpAhead(SIXTEEN_MINUTES_MS);
      await Promise.all(Array.from({ length: 8 }, () => expireDue()));
      await expireDue();

      await expect(counts(poolId)).resolves.toEqual({ held: 0, sold: 0 });
    });

    it('stays correct while buyers and the sweeper race for one pool', async () => {
      const poolId = await createPool(10);

      for (let index = 0; index < 10; index += 1) {
        await place([{ poolId, quantity: 1 }]);
      }

      jumpAhead(SIXTEEN_MINUTES_MS);

      const [outcomes] = await Promise.all([
        Promise.all(Array.from({ length: 40 }, () => placeOutcome([{ poolId, quantity: 1 }]))),
        expireDue(),
        expireDue(),
      ]);

      const { held } = await counts(poolId);

      // Holds placed during the race expire 15 minutes after the jumped clock, so they stay.
      expect(held).toBe(outcomes.filter((outcome) => outcome === 'held').length);
      expect(held).toBeLessThanOrEqual(10);
    });

    it('frees the last ticket for the next buyer', async () => {
      const poolId = await createPool(1);

      await place([{ poolId, quantity: 1 }]);
      await expect(placeOutcome([{ poolId, quantity: 1 }])).resolves.toBe('INSUFFICIENT_CAPACITY');

      jumpAhead(SIXTEEN_MINUTES_MS);
      await expireDue();

      await expect(placeOutcome([{ poolId, quantity: 1 }])).resolves.toBe('held');
    });

    it('does not touch a hold that was already released', async () => {
      const poolId = await createPool(5);
      const checkoutId = randomUUID();

      await place([{ poolId, quantity: 2 }], checkoutId);
      await place([{ poolId, quantity: 1 }]);
      await release(checkoutId);

      jumpAhead(SIXTEEN_MINUTES_MS);
      await expireDue();

      await expect(counts(poolId)).resolves.toEqual({ held: 0, sold: 0 });
      await expect(db().hold.findMany({ where: { checkoutId } })).resolves.toMatchObject([
        { status: 'RELEASED' },
      ]);
    });

    it('announces each expired checkout through the outbox, once', async () => {
      const poolA = await createPool(5);
      const poolB = await createPool(5);
      const checkoutId = randomUUID();

      await place(
        [
          { poolId: poolA, quantity: 1 },
          { poolId: poolB, quantity: 1 },
        ],
        checkoutId,
      );
      jumpAhead(SIXTEEN_MINUTES_MS);
      await expireDue();
      await expireDue();

      const events = await db().outboxEvent.findMany({ where: { topic: HOLD_EXPIRED_TOPIC } });
      const matching = events.filter(
        ({ payload }) => (payload as { checkoutId?: string }).checkoutId === checkoutId,
      );

      expect(matching).toHaveLength(1);
    });
  });
});
