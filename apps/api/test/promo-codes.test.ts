import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import {
  auditListSchema,
  eventSchema,
  problemSchema,
  promoCodeListSchema,
  promoCodeSchema,
} from '@ticketpulse/contracts';
import { ClsService } from 'nestjs-cls';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '../src/core/database/prisma.service.js';
import type { DomainEventRegistry } from '../src/core/outbox/domain-event-registry.js';
import { TenantContext } from '../src/core/tenancy/tenant-context.js';
import { ReleaseExpiredPromosHandler } from '../src/modules/promotions/application/release-expired-promos.handler.js';
import { PromoRedemptionsService } from '../src/modules/promotions/index.js';
import { PromoRedemptionsRepository } from '../src/modules/promotions/infrastructure/promo-redemptions.repository.js';

import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

const details = {
  name: 'Promo Festival',
  description: 'By the river.',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  refundPolicy: 'UP_TO_7_DAYS',
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};

const PARALLEL_BUYERS = 100;

describe('promo codes', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let owner: Account;
  let door: Account;
  let finance: Account;
  let organizationId: string;
  let otherOwner: Account;
  let otherOrganizationId: string;
  let eventId: string;
  let ticketId: string;
  let otherTicketId: string;

  const orgPath = (org = organizationId) => `/v1/organizations/${org}`;
  const eventPath = (id = eventId, org = organizationId) => `${orgPath(org)}/events/${id}`;
  const codesPath = (id = eventId, org = organizationId) => `${eventPath(id, org)}/promo-codes`;

  const send = (method: 'post' | 'patch' | 'delete', account: Account, path: string) =>
    request(app.getHttpServer())
      [method](path)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

  const read = (account: Account, path: string) =>
    request(app.getHttpServer()).get(path).set('Cookie', account.cookie);

  async function newEvent(account = owner, org = organizationId) {
    const response = await send('post', account, `${orgPath(org)}/events`)
      .send(details)
      .expect(201);

    return eventSchema.parse(response.body).id;
  }

  async function newTicket(id: string, name: string) {
    const category = await send('post', owner, `${eventPath(id)}/ticket-categories`)
      .send({ name: `Category ${name}`, description: '' })
      .expect(201);
    const created = await send('post', owner, `${eventPath(id)}/ticket-types`)
      .send({
        categoryId: (category.body as { id: string }).id,
        name,
        description: '',
        itemType: 'ADMISSION',
        saleMode: 'STANDALONE',
        visibility: 'PUBLIC',
        kind: 'PAID',
        priceMinor: 2000,
        currency: 'GBP',
        ownCapacity: 100,
        poolIds: [],
        salesStartsAt: null,
        salesEndsAt: null,
        validFrom: null,
        validUntil: null,
        releaseAfterId: null,
        minPerOrder: 1,
        maxPerOrder: 10,
        maxPerParent: null,
        minimumAge: null,
        parentIds: [],
        optionGroupIds: [],
        imageId: null,
      })
      .expect(201);

    return (created.body as { id: string }).id;
  }

  const input = (change: object = {}) => ({
    code: `CODE${randomUUID().slice(0, 8)}`,
    discountType: 'PERCENT',
    value: 1000,
    currency: 'GBP',
    ticketTypeIds: [],
    startsAt: null,
    endsAt: null,
    maxUses: null,
    maxPerCustomer: null,
    isActive: true,
    ...change,
  });

  async function createCode(change: object = {}) {
    const response = await send('post', owner, codesPath()).send(input(change)).expect(201);

    return promoCodeSchema.parse(response.body);
  }

  const update = (id: string, version: number, change: object) =>
    send('patch', owner, `${codesPath()}/${id}`)
      .set('If-Match', String(version))
      .send(input(change));

  const asTenant = <Result>(organization: string, work: () => Promise<Result>) =>
    app.get(ClsService).run(() => {
      app.get(TenantContext).enter(organization);

      return work();
    });

  const redemptions = () => app.get(PromoRedemptionsService, { strict: false });
  const confirm = (checkoutId: string, organization = organizationId) =>
    prisma.$transaction((transaction) =>
      app
        .get(PromoRedemptionsRepository, { strict: false })
        .confirm(transaction, organization, checkoutId, null),
    );

  const apply = (code: string, change: object = {}) =>
    asTenant(organizationId, () =>
      redemptions().apply({
        eventId,
        checkoutId: randomUUID(),
        code,
        currency: 'GBP',
        email: `${randomUUID()}@example.com`,
        ticketTypeIds: [ticketId],
        ...change,
      }),
    );

  const usedCount = async (id: string) =>
    (await prisma.promoCode.findUniqueOrThrow({ where: { id } })).used;

  const codeOf = (body: unknown) => problemSchema.parse(body).code;

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    organizationId = (await createOrganization(app, owner)).id;
    door = await createAccount(app);
    await addMember(app, organizationId, door, 'door_staff');
    finance = await createAccount(app);
    await addMember(app, organizationId, finance, 'finance');
    otherOwner = await createAccount(app);
    otherOrganizationId = (await createOrganization(app, otherOwner)).id;
    eventId = await newEvent();
    ticketId = await newTicket(eventId, 'Pass');
    otherTicketId = await newTicket(eventId, 'Other');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('managing codes', () => {
    it('creates a code in upper case, ready to use', async () => {
      const created = await createCode({ code: ' summer-25 ', ticketTypeIds: [ticketId] });

      expect(created).toMatchObject({
        code: 'SUMMER-25',
        used: 0,
        state: 'ACTIVE',
        ticketTypeIds: [ticketId],
      });
    });

    it('refuses the same code twice in one event, whatever its case', async () => {
      const { code } = await createCode();
      const response = await send('post', owner, codesPath())
        .send(input({ code: code.toLowerCase() }))
        .expect(409);

      expect(codeOf(response.body)).toBe('PROMO_CODE_TAKEN');
    });

    it('allows the same code on another event', async () => {
      const { code } = await createCode();
      const other = await newEvent();

      await send('post', owner, codesPath(other)).send(input({ code })).expect(201);
    });

    it.each([
      ['over 100%', { discountType: 'PERCENT', value: 10_001 }],
      ['nothing off', { value: 0 }],
      ['a short code', { code: 'AB' }],
      ['odd characters', { code: 'SUM MER!' }],
      [
        'an end before the start',
        { startsAt: '2030-02-01T00:00:00Z', endsAt: '2030-01-01T00:00:00Z' },
      ],
      ['a customer limit above the total', { maxUses: 1, maxPerCustomer: 2 }],
    ])('refuses %s', async (_name, change) => {
      await send('post', owner, codesPath()).send(input(change)).expect(422);
    });

    it('refuses another event’s ticket', async () => {
      const other = await newEvent();
      const foreign = await newTicket(other, 'Foreign');
      const response = await send('post', owner, codesPath())
        .send(input({ ticketTypeIds: [foreign] }))
        .expect(422);

      expect(codeOf(response.body)).toBe('PROMO_TICKET_NOT_IN_EVENT');
    });

    it('edits an unused code freely, and moves its version on', async () => {
      const code = await createCode();
      const response = await update(code.id, code.version, {
        code: code.code,
        value: 2000,
        ticketTypeIds: [ticketId],
      }).expect(200);

      expect(promoCodeSchema.parse(response.body)).toMatchObject({
        value: 2000,
        version: code.version + 1,
        ticketTypeIds: [ticketId],
      });
    });

    it('refuses a stale edit', async () => {
      const code = await createCode();

      await update(code.id, code.version + 1, { code: code.code }).expect(409);
    });

    it('locks the discount and name once used, but not the limits', async () => {
      const code = await createCode({ maxUses: 10 });

      await apply(code.code);

      const value = await update(code.id, code.version, { code: code.code, value: 5000 });
      const renamed = await update(code.id, code.version, { code: 'RENAMED' });

      expect(codeOf(value.body)).toBe('PROMO_CODE_LOCKED');
      expect(codeOf(renamed.body)).toBe('PROMO_CODE_LOCKED');

      await update(code.id, code.version, { code: code.code, maxUses: 20 }).expect(200);
    });

    it('refuses a limit below what’s been used', async () => {
      const code = await createCode({ maxUses: 10 });

      await apply(code.code);
      await apply(code.code);

      const response = await update(code.id, code.version, {
        code: code.code,
        maxUses: 1,
      }).expect(409);

      expect(codeOf(response.body)).toBe('PROMO_LIMIT_TOO_LOW');
    });

    it('deletes an unused code, and keeps a used one', async () => {
      const unused = await createCode();
      const used = await createCode();

      await apply(used.code);
      await send('delete', owner, `${codesPath()}/${unused.id}`).expect(204);

      const response = await send('delete', owner, `${codesPath()}/${used.id}`).expect(409);

      expect(codeOf(response.body)).toBe('PROMO_CODE_IN_USE');
    });

    it('shows a live state', async () => {
      const scheduled = await createCode({ startsAt: '2100-01-01T00:00:00Z' });
      const ended = await createCode({ endsAt: '2020-01-01T00:00:00Z' });
      const paused = await createCode({ isActive: false });
      const response = await read(owner, codesPath()).expect(200);
      const { items } = promoCodeListSchema.parse(response.body);
      const stateOf = (id: string) => items.find((item) => item.id === id)?.state;

      expect(stateOf(scheduled.id)).toBe('SCHEDULED');
      expect(stateOf(ended.id)).toBe('ENDED');
      expect(stateOf(paused.id)).toBe('PAUSED');
    });

    it('records changes in the audit log', async () => {
      const code = await createCode();

      await update(code.id, code.version, { code: code.code, value: 2000 }).expect(200);
      await send('delete', owner, `${codesPath()}/${code.id}`).expect(204);

      const response = await read(
        owner,
        `${orgPath()}/audit-log?category=PROMOTIONS&pageSize=100`,
      ).expect(200);
      const actions = auditListSchema
        .parse(response.body)
        .items.filter(({ targetId }) => targetId === code.id)
        .map(({ action }) => action);

      expect(actions.sort()).toEqual([
        'PROMO_CODE_CHANGED',
        'PROMO_CODE_CREATED',
        'PROMO_CODE_DELETED',
      ]);
    });
  });

  describe('access', () => {
    it('lets finance read, but not change', async () => {
      await read(finance, codesPath()).expect(200);
      await send('post', finance, codesPath()).send(input()).expect(403);
    });

    it('keeps codes from door staff, because a code is worth money', async () => {
      await read(door, codesPath()).expect(403);
    });

    it('treats another organization as missing, by either route', async () => {
      const code = await createCode();

      await read(otherOwner, codesPath()).expect(404);

      const own = await newEvent(otherOwner, otherOrganizationId);
      const path = `${codesPath(own, otherOrganizationId)}/${code.id}`;

      await send('delete', otherOwner, path).expect(404);
      await send('patch', otherOwner, path)
        .set('If-Match', String(code.version))
        .send(input())
        .expect(404);
      expect(await prisma.promoCode.count({ where: { id: code.id } })).toBe(1);
    });
  });

  describe('batches', () => {
    const batch = (change: object = {}) => ({
      name: 'Street team',
      prefix: 'STREET',
      quantity: 25,
      discountType: 'PERCENT',
      value: 1000,
      currency: 'GBP',
      ticketTypeIds: [],
      startsAt: null,
      endsAt: null,
      maxUses: 1,
      maxPerCustomer: null,
      isActive: true,
      ...change,
    });
    const generate = (body: object, account = owner, path = codesPath()) =>
      request(app.getHttpServer())
        .post(`${path}/batches`)
        .set('Cookie', account.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .send(body);
    const unique = (stem: string) => `${stem} ${randomUUID().slice(0, 8)}`;

    it('makes every code at once, on the same terms', async () => {
      const name = unique('Crew');
      const response = await generate(
        batch({ name, prefix: 'crew', ticketTypeIds: [ticketId] }),
      ).expect(201);

      expect(response.body).toEqual({ name, created: 25 });

      const rows = await prisma.promoCode.findMany({
        where: { batchName: name },
        include: { tickets: true },
      });

      expect(rows).toHaveLength(25);
      expect(new Set(rows.map(({ code }) => code)).size).toBe(25);

      for (const { code, maxUses, tickets } of rows) {
        expect(code).toMatch(/^CREW-/);
        expect(maxUses).toBe(1);
        expect(tickets.map(({ ticketTypeId }) => ticketTypeId)).toEqual([ticketId]);
      }
    });

    it("can't reach another event's ticket", async () => {
      await generate(batch({ ticketTypeIds: [randomUUID()] })).expect(422);
    });

    it('refuses too many at once, or a limit that makes no sense', async () => {
      await generate(batch({ quantity: 2_001 })).expect(422);
      await generate(batch({ quantity: 0 })).expect(422);
      await generate(batch({ prefix: 'a b' })).expect(422);
      await generate(batch({ maxUses: 1, maxPerCustomer: 2 })).expect(422);
      await generate(batch({ discountType: 'PERCENT', value: 10_001 })).expect(422);
    });

    it('is for roles that can edit, in the organisation that owns the event', async () => {
      const member = await createAccount(app);

      await addMember(app, organizationId, member, 'finance');
      await generate(batch(), member).expect(403);
      await generate(batch(), otherOwner).expect(404);
    });

    it('records one audit entry for the whole batch', async () => {
      const name = unique('Audited');

      await generate(batch({ name, quantity: 5 })).expect(201);

      expect(await prisma.auditLog.count({ where: { targetLabel: name } })).toBe(1);
    });

    it('filters to one batch in the list, and lists batches with their uses', async () => {
      const name = unique('Listed');

      await generate(batch({ name, quantity: 3 })).expect(201);

      const list = await read(owner, `${codesPath()}?batch=${encodeURIComponent(name)}`).expect(
        200,
      );
      const page = promoCodeListSchema.parse(list.body);

      expect(page.total).toBe(3);
      expect(page.items.every(({ batchName }) => batchName === name)).toBe(true);

      const { body } = (await read(owner, `${codesPath()}/batches`).expect(200)) as {
        body: { items: { name: string; codes: number; used: number }[] };
      };

      expect(body.items.find((item) => item.name === name)).toEqual({ name, codes: 3, used: 0 });
    });

    it('pages in the database, with state filters that match each label', async () => {
      const name = unique('States');

      await generate(batch({ name, quantity: 2, isActive: false })).expect(201);

      const paused = await read(
        owner,
        `${codesPath()}?batch=${encodeURIComponent(name)}&state=PAUSED`,
      ).expect(200);
      const active = await read(
        owner,
        `${codesPath()}?batch=${encodeURIComponent(name)}&state=ACTIVE`,
      ).expect(200);

      expect(promoCodeListSchema.parse(paused.body).total).toBe(2);
      expect(promoCodeListSchema.parse(active.body).total).toBe(0);
    });

    it('downloads as a spreadsheet, with only what the filter matched', async () => {
      const name = unique('Export');

      await generate(batch({ name, quantity: 2 })).expect(201);

      const response = await read(
        owner,
        `${codesPath()}/export?batch=${encodeURIComponent(name)}`,
      ).expect(200);
      const [header, ...rows] = response.text.trim().split('\r\n');

      expect(response.headers['content-type']).toContain('text/csv');
      expect(header).toBe('Code,Discount,Used,Total uses,Status,Batch');
      expect(rows).toHaveLength(2);
      expect(rows[0]).toContain('10%');
    });

    it('pauses and resumes a whole batch, and stops its codes working', async () => {
      const name = unique('Leaked');

      await generate(batch({ name, prefix: 'LEAK', quantity: 2 })).expect(201);

      const setStatus = (isActive: boolean, batchName = name) =>
        request(app.getHttpServer())
          .patch(`${codesPath()}/batches`)
          .set('Cookie', owner.cookie)
          .set('Origin', DASHBOARD_ORIGIN)
          .send({ name: batchName, isActive });

      await setStatus(false).expect(204);

      const [first] = await prisma.promoCode.findMany({ where: { batchName: name } });

      await expect(apply(first?.code ?? '')).rejects.toMatchObject({
        code: 'PROMO_CODE_NOT_VALID',
      });

      await setStatus(true).expect(204);
      await expect(apply(first?.code ?? '')).resolves.toBeDefined();
      await setStatus(false, 'Nothing like this').expect(404);
    });
  });

  describe('applying a code', () => {
    it('gives the discount and the tickets it applies to, whatever the case typed', async () => {
      const code = await createCode({ ticketTypeIds: [ticketId], value: 1500 });
      const applied = await apply(code.code.toLowerCase(), {
        ticketTypeIds: [ticketId, otherTicketId],
      });

      expect(applied).toMatchObject({
        promoCodeId: code.id,
        discount: { type: 'PERCENT', percentBp: 1500 },
        ticketTypeIds: [ticketId],
      });
    });

    it.each([
      ['unknown', () => Promise.resolve('NOSUCHCODE')],
      ['paused', async () => (await createCode({ isActive: false })).code],
      ['not started', async () => (await createCode({ startsAt: '2100-01-01T00:00:00Z' })).code],
      ['ended', async () => (await createCode({ endsAt: '2020-01-01T00:00:00Z' })).code],
    ])('gives one answer for a code that is %s', async (_name, codeFor) => {
      await expect(apply(await codeFor())).rejects.toMatchObject({ code: 'PROMO_CODE_NOT_VALID' });
    });

    it('refuses a basket with none of its tickets', async () => {
      const { code, id } = await createCode({ ticketTypeIds: [otherTicketId] });

      await expect(apply(code)).rejects.toMatchObject({ code: 'PROMO_CODE_NOT_VALID' });
      expect(await usedCount(id)).toBe(0);
    });

    it('takes one use for a retry of the same checkout', async () => {
      const { code, id } = await createCode({ maxUses: 5 });
      const checkoutId = randomUUID();

      await apply(code, { checkoutId });
      await apply(code, { checkoutId });
      expect(await usedCount(id)).toBe(1);
      expect(await prisma.promoRedemption.count({ where: { checkoutId } })).toBe(1);
    });

    it('takes one use for parallel retries of the same checkout', async () => {
      const { code, id } = await createCode({ maxUses: 5 });
      const checkoutId = randomUUID();

      await Promise.all(Array.from({ length: 12 }, () => apply(code, { checkoutId })));
      expect(await usedCount(id)).toBe(1);
    });

    it('gives the old code’s use back when a checkout changes code', async () => {
      const first = await createCode();
      const second = await createCode();
      const checkoutId = randomUUID();

      await apply(first.code, { checkoutId });
      await apply(second.code, { checkoutId });

      expect(await usedCount(first.id)).toBe(0);
      expect(await usedCount(second.id)).toBe(1);
    });

    it('won’t apply one organization’s code for another', async () => {
      const { code } = await createCode();

      await expect(
        asTenant(otherOrganizationId, () =>
          redemptions().apply({
            eventId,
            checkoutId: randomUUID(),
            code,
            currency: 'GBP',
            email: 'a@example.com',
            ticketTypeIds: [ticketId],
          }),
        ),
      ).rejects.toMatchObject({ code: 'PROMO_CODE_NOT_VALID' });
    });
  });

  describe('atomic limits', () => {
    it(`lets exactly 1 of ${String(PARALLEL_BUYERS)} parallel buyers take the last use`, async () => {
      const { code, id } = await createCode({ maxUses: 1 });
      const results = await Promise.allSettled(
        Array.from({ length: PARALLEL_BUYERS }, () => apply(code)),
      );

      const refused = results.flatMap((result) =>
        result.status === 'rejected' ? [result.reason as { code?: string }] : [],
      );

      expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
      expect(await usedCount(id)).toBe(1);
      // A polite answer, not the database's guard going off.
      expect(new Set(refused.map(({ code: reason }) => reason))).toEqual(
        new Set(['PROMO_CODE_NOT_VALID']),
      );
    });

    it('refuses a code paused in the moment after it was read', async () => {
      const { id } = await createCode();

      await prisma.promoCode.update({ where: { id }, data: { isActive: false } });

      await expect(
        app.get(PromoRedemptionsRepository, { strict: false }).take({
          organizationId,
          eventId,
          promoCodeId: id,
          checkoutId: randomUUID(),
          customerHash: 'x',
          maxPerCustomer: null,
        }),
      ).rejects.toMatchObject({ code: 'PROMO_CODE_NOT_VALID' });
      expect(await usedCount(id)).toBe(0);
    });

    it('lets one customer take only their limit, even in parallel', async () => {
      const { code, id } = await createCode({ maxPerCustomer: 2 });
      const results = await Promise.allSettled(
        Array.from({ length: 20 }, () => apply(code, { email: 'Same@Example.com' })),
      );

      expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(2);
      expect(await usedCount(id)).toBe(2);
    });

    it('counts a customer’s address the same in any case', async () => {
      const { code } = await createCode({ maxPerCustomer: 1 });

      await apply(code, { email: 'buyer@example.com' });
      await expect(apply(code, { email: 'BUYER@example.com' })).rejects.toMatchObject({
        code: 'PROMO_CODE_NOT_VALID',
      });
    });

    it('has the database refuse going over or under, as the final guard', async () => {
      const { id } = await createCode({ maxUses: 1 });

      await expect(prisma.promoCode.update({ where: { id }, data: { used: 2 } })).rejects.toThrow(
        'promo_code_uses_within_limit',
      );
      await expect(prisma.promoCode.update({ where: { id }, data: { used: -1 } })).rejects.toThrow(
        'promo_code_uses_not_negative',
      );
    });

    it('allows one live use per checkout at the database', async () => {
      const { id } = await createCode();
      const row = { organizationId, eventId, promoCodeId: id, customerHash: 'x' };
      const checkoutId = randomUUID();

      await prisma.promoRedemption.create({ data: { ...row, checkoutId } });
      await expect(
        prisma.promoRedemption.create({ data: { ...row, checkoutId } }),
      ).rejects.toThrow();
    });
  });

  describe('releasing and confirming', () => {
    it('gives a use back, once, however often it’s released', async () => {
      const { code, id } = await createCode({ maxUses: 1 });
      const checkoutId = randomUUID();

      await apply(code, { checkoutId });
      await asTenant(organizationId, () => redemptions().release(checkoutId));
      await asTenant(organizationId, () => redemptions().release(checkoutId));

      expect(await usedCount(id)).toBe(0);
      await apply(code);
    });

    it('gives back one use for parallel releases of one checkout', async () => {
      const { code, id } = await createCode();
      const checkoutId = randomUUID();

      await apply(code);
      await apply(code, { checkoutId });

      const results = await Promise.allSettled(
        Array.from({ length: 10 }, () =>
          asTenant(organizationId, () => redemptions().release(checkoutId)),
        ),
      );

      expect(results.every(({ status }) => status === 'fulfilled')).toBe(true);
      expect(await usedCount(id)).toBe(1);
    });

    it('keeps a use once the order is confirmed', async () => {
      const { code, id } = await createCode({ maxUses: 1 });
      const checkoutId = randomUUID();

      await apply(code, { checkoutId });
      await confirm(checkoutId);
      await asTenant(organizationId, () => redemptions().release(checkoutId));

      expect(await usedCount(id)).toBe(1);
    });

    it('gives a use back when the checkout’s hold expires, even if told twice', async () => {
      const { code, id } = await createCode({ maxUses: 1 });
      const checkoutId = randomUUID();
      const handler = new ReleaseExpiredPromosHandler(
        { on: () => undefined } as unknown as DomainEventRegistry,
        app.get(PromoRedemptionsRepository, { strict: false }),
      );

      await apply(code, { checkoutId });
      await handler.handle({ checkoutId });
      await handler.handle({ checkoutId });

      expect(await usedCount(id)).toBe(0);
    });

    it('can’t be confirmed from another organization', async () => {
      const { code } = await createCode();
      const checkoutId = randomUUID();

      await apply(code, { checkoutId });
      await confirm(checkoutId, otherOrganizationId);

      const { status } = await prisma.promoRedemption.findFirstOrThrow({ where: { checkoutId } });

      expect(status).toBe('HELD');
    });

    it('can’t be released from another organization', async () => {
      const { code, id } = await createCode();
      const checkoutId = randomUUID();

      await apply(code, { checkoutId });
      await asTenant(otherOrganizationId, () => redemptions().release(checkoutId));

      expect(await usedCount(id)).toBe(1);
    });
  });

  describe('duplicating the event', () => {
    it('copies codes with fresh uses and moved dates, dropping those that lost their tickets', async () => {
      const event = await newEvent();
      const kept = await newTicket(event, 'Kept');
      const retired = await newTicket(event, 'Retired');
      const everything = { ...input({ code: 'EVERYTHING', startsAt: '2030-01-01T00:00:00.000Z' }) };

      await send('post', owner, codesPath(event)).send(everything).expect(201);
      await send('post', owner, codesPath(event))
        .send(input({ code: 'KEPT', ticketTypeIds: [kept, retired] }))
        .expect(201);
      await send('post', owner, codesPath(event))
        .send(input({ code: 'GONE', ticketTypeIds: [retired] }))
        .expect(201);
      await prisma.ticketType.update({ where: { id: retired }, data: { status: 'ARCHIVED' } });
      await prisma.promoCode.updateMany({ where: { eventId: event }, data: { used: 3 } });

      const response = await send('post', owner, `${eventPath(event)}/duplicate`)
        .send({ name: 'Copy', startsAt: '2031-07-02T15:00:00.000Z' })
        .expect(201);
      const copyId = eventSchema.parse(response.body).id;
      const listed = await read(owner, codesPath(copyId)).expect(200);
      const { items } = promoCodeListSchema.parse(listed.body);
      const byCode = (name: string) => items.find(({ code }) => code === name);

      expect(items.map(({ code }) => code).sort()).toEqual(['EVERYTHING', 'KEPT']);
      expect(items.every(({ used }) => used === 0)).toBe(true);
      expect(byCode('EVERYTHING')?.ticketTypeIds).toEqual([]);
      expect(byCode('EVERYTHING')?.startsAt).toBe('2031-01-01T00:00:00.000Z');
      expect(byCode('KEPT')?.ticketTypeIds).toHaveLength(1);
      expect(byCode('KEPT')?.ticketTypeIds).not.toContain(kept);
    });
  });
});
