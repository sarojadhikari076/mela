import { randomUUID } from 'node:crypto';

import { createdCheckoutSchema, problemSchema, type CreatedCheckout } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { HoldsService } from '../src/modules/inventory/index.js';

import {
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { assertOwnDatabase, useOwnDatabase } from './support/database.js';
import {
  buyerPayload,
  eventPayload,
  ticketTypePayload,
  type TicketTypePayload,
} from './support/payloads.js';

const details = eventPayload({ refundPolicy: 'UP_TO_7_DAYS' });

const buyer = buyerPayload({ email: ' Ada@Example.com ' });

type Event = { id: string; slug: string; version: number };
type Ticket = { id: string };

describe('checkout', () => {
  let app: INestApplication<App>;
  let dropDatabase: () => Promise<void>;
  let prisma: PrismaService;
  let owner: Account;
  let organizationId: string;
  let categoryId: string;
  let event: Event;

  const http = () => request(app.getHttpServer());
  const as = (method: 'post' | 'patch' | 'put', path: string) =>
    http()[method](path).set('Cookie', owner.cookie).set('Origin', DASHBOARD_ORIGIN);
  const orgPath = () => `/v1/organizations/${organizationId}`;

  async function addTicket(
    change: Partial<TicketTypePayload> = {},
    eventId = event.id,
    category = categoryId,
  ) {
    const body: unknown = (
      await as('post', `${orgPath()}/events/${eventId}/ticket-types`)
        .send(ticketTypePayload(category, change))
        .expect(201)
    ).body;

    return body as Ticket;
  }

  async function publishedEvent(): Promise<{ event: Event; categoryId: string }> {
    const created = await as('post', `${orgPath()}/events`).send(details).expect(201);
    const draft = created.body as Event;
    const category = await as('post', `${orgPath()}/events/${draft.id}/ticket-categories`)
      .send({ name: 'General admission', description: '' })
      .expect(201);
    const newCategoryId = (category.body as { id: string }).id;

    await addTicket({}, draft.id, newCategoryId);

    const { version } = await prisma.event.findUniqueOrThrow({ where: { id: draft.id } });
    const published = await as('post', `${orgPath()}/events/${draft.id}/publish`)
      .set('If-Match', String(version))
      .expect(200);

    return { event: published.body as Event, categoryId: newCategoryId };
  }

  const start = (
    lines: object[],
    clientKey: string = randomUUID(),
    slug = event.slug,
    deviceKey: string = randomUUID(),
  ) => http().post('/v1/checkouts').send({ eventSlug: slug, clientKey, deviceKey, lines });

  const buy = (ticket: Ticket, quantity = 1, choiceIds: string[] = []) =>
    start([{ ticketTypeId: ticket.id, quantity, choiceIds }]);

  async function started(ticket: Ticket, quantity = 1): Promise<CreatedCheckout> {
    const body: unknown = (await buy(ticket, quantity).expect(201)).body;

    return createdCheckoutSchema.parse(body);
  }

  const withToken = (call: request.Test, token: string) => call.set('x-checkout-token', token);

  const stock = (ticket: Ticket) =>
    prisma.inventoryPool.findFirstOrThrow({
      where: { ticketTypes: { some: { ticketTypeId: ticket.id } } },
    });

  beforeAll(async () => {
    // This file drives the global hold sweep, so it gets a database of its own rather than
    // racing another file's sweep for the same rows. See `support/database.ts`.
    dropDatabase = await useOwnDatabase('checkout');
    app = await createHttpApp();
    await assertOwnDatabase(app, 'checkout');
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    await connectPayouts(app, organizationId);
    ({ event, categoryId } = await publishedEvent());
  });

  afterAll(async () => {
    await app.close();
    await dropDatabase();
  });

  it('holds capacity, and quotes from the server', async () => {
    const ticket = await addTicket();
    const checkout = await started(ticket, 2);

    expect(checkout).toMatchObject({
      status: 'OPEN',
      eventSlug: event.slug,
      lines: [{ quantity: 2, name: 'Weekend Pass', unitPrice: { amountMinor: 2000 } }],
      bookingFee: { amountMinor: 130 },
      total: { amountMinor: 4130, currency: 'GBP' },
    });
    expect((await stock(ticket)).held).toBe(2);
  });

  it('stops one device holding capacity for a crowd', async () => {
    const ticket = await addTicket({ ownCapacity: 50 });
    const device = randomUUID();
    const hold = () =>
      start(
        [{ ticketTypeId: ticket.id, quantity: 1, choiceIds: [] }],
        randomUUID(),
        event.slug,
        device,
      );

    // Three at once is the limit (doc 07). The fourth is refused in words a buyer can act on.
    await hold().expect(201);
    await hold().expect(201);
    await hold().expect(201);

    const refused = await hold().expect(429);

    expect(problemSchema.parse(refused.body)).toMatchObject({
      code: 'TOO_MANY_CHECKOUTS',
      detail: 'Finish or leave one of your other checkouts, then try again.',
    });

    // Another device is unaffected, and so is a repeat of a checkout this device already has.
    await start([{ ticketTypeId: ticket.id, quantity: 1, choiceIds: [] }]).expect(201);
  });

  it('lets a device start again once its earlier hold has lapsed', async () => {
    const ticket = await addTicket({ ownCapacity: 50 });
    const device = randomUUID();
    const hold = () =>
      start(
        [{ ticketTypeId: ticket.id, quantity: 1, choiceIds: [] }],
        randomUUID(),
        event.slug,
        device,
      );

    await hold().expect(201);
    await hold().expect(201);
    await hold().expect(201);
    await hold().expect(429);

    // A lapsed checkout stops counting by itself: nothing has to remember to decrement it.
    await prisma.checkout.updateMany({
      where: { deviceKey: device },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });

    await hold().expect(201);
  });

  it('records the device and the address it was started from, for the hold limits', async () => {
    const ticket = await addTicket();
    const device = randomUUID();
    const clientKey = randomUUID();

    await http()
      .post('/v1/checkouts')
      // Trusted here because the test environment sets TRUSTED_PROXIES to loopback.
      .set('X-Forwarded-For', '203.0.113.7')
      .send({
        eventSlug: event.slug,
        clientKey,
        deviceKey: device,
        lines: [{ ticketTypeId: ticket.id, quantity: 1, choiceIds: [] }],
      })
      .expect(201);

    const stored = await prisma.checkout.findFirstOrThrow({ where: { clientKey } });

    expect(stored).toMatchObject({ deviceKey: device, clientAddress: '203.0.113.7' });

    // The same query the address limit counts with, which is what the index serves.
    await expect(
      prisma.checkout.count({
        where: { clientAddress: '203.0.113.7', status: 'OPEN', expiresAt: { gt: new Date() } },
      }),
    ).resolves.toBeGreaterThanOrEqual(1);
  });

  it('ignores any price a browser sends', async () => {
    const ticket = await addTicket();

    await start([{ ticketTypeId: ticket.id, quantity: 1, choiceIds: [], priceMinor: 1 }]).expect(
      422,
    );
  });

  it('returns the same checkout for a repeated request, holding once', async () => {
    const ticket = await addTicket();
    const key = randomUUID();
    const lines = [{ ticketTypeId: ticket.id, quantity: 2, choiceIds: [] }];
    const [first, second] = await Promise.all([start(lines, key), start(lines, key)]);
    const third = await start(lines, key).expect(201);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect((third.body as { id: string }).id).toBe((first.body as { id: string }).id);
    expect((third.body as { token: string }).token).toBe((first.body as { token: string }).token);
    expect((await stock(ticket)).held).toBe(2);
  });

  it('gives 100 parallel buyers of one ticket exactly one hold', async () => {
    const ticket = await addTicket({ ownCapacity: 1 });
    const responses = await Promise.all(Array.from({ length: 100 }, () => buy(ticket)));

    expect(responses.filter(({ status }) => status === 201)).toHaveLength(1);
    expect(responses.filter(({ status }) => status === 409)).toHaveLength(99);
    expect((await stock(ticket)).held).toBe(1);
    expect(
      await prisma.checkout.count({ where: { items: { some: { ticketTypeId: ticket.id } } } }),
    ).toBe(1);
  }, 60_000);

  it('never tells a buyer how many are left', async () => {
    const ticket = await addTicket({ ownCapacity: 2 });
    const body: unknown = (await buy(ticket, 3).expect(409)).body;

    expect(body).toMatchObject({ code: 'TICKETS_UNAVAILABLE' });
    expect(JSON.stringify(body)).not.toMatch(/"available"|capacity|poolId/);
  });

  it('holds all of a basket or none of it', async () => {
    const plenty = await addTicket();
    const scarce = await addTicket({ ownCapacity: 1 });

    await start([
      { ticketTypeId: plenty.id, quantity: 2, choiceIds: [] },
      { ticketTypeId: scarce.id, quantity: 2, choiceIds: [] },
    ]).expect(409);

    expect((await stock(plenty)).held).toBe(0);
  });

  it.each([
    ['a paused ticket', async () => addTicket({ salesStartsAt: '2029-01-01T00:00:00.000Z' }), 409],
    ['too many', async () => addTicket({ maxPerOrder: 0 + 1 }), 422],
  ])('refuses %s', async (_name, make, status) => {
    await buy(await make(), 2).expect(status);
  });

  it("refuses another event's ticket, a draft and a cancelled event", async () => {
    const other = await publishedEvent();
    const foreign = await addTicket({}, other.event.id, other.categoryId);

    await buy(foreign).expect(409);

    const draft = (await as('post', `${orgPath()}/events`).send(details).expect(201)).body as Event;

    await start([], randomUUID(), draft.slug).expect(422);
    await start(
      [{ ticketTypeId: foreign.id, quantity: 1, choiceIds: [] }],
      randomUUID(),
      draft.slug,
    ).expect(404);

    const { version } = await prisma.event.findUniqueOrThrow({ where: { id: other.event.id } });

    await as('post', `${orgPath()}/events/${other.event.id}/cancel`)
      .set('If-Match', String(version))
      .expect(200);
    await start(
      [{ ticketTypeId: foreign.id, quantity: 1, choiceIds: [] }],
      randomUUID(),
      other.event.slug,
    ).expect(409);
  });

  describe('the event’s own minimum age', () => {
    it('asks for the event’s own age, even when no ticket names one (decision 553)', async () => {
      const adults = await publishedEvent();

      await prisma.event.update({ where: { id: adults.event.id }, data: { minimumAge: 18 } });

      const ticket = await addTicket({}, adults.event.id, adults.categoryId);
      const body: unknown = (
        await start(
          [{ ticketTypeId: ticket.id, quantity: 1, choiceIds: [] }],
          randomUUID(),
          adults.event.slug,
        ).expect(201)
      ).body;
      const { id, token, minimumAge } = createdCheckoutSchema.parse(body);
      const call = () => withToken(http().patch(`/v1/checkouts/${id}`), token);

      expect(minimumAge).toBe(18);
      await call().send(buyer).expect(422);
      await call()
        .send({ ...buyer, ageConfirmed: true })
        .expect(200);
    });
  });

  // Decision 599: a name and an email are a whole buyer.
  it('takes a buyer with no phone and no address', async () => {
    const { id, token } = await started(await addTicket());
    const blank = { phone: '', addressLine1: '', addressLine2: '', city: '', postcode: '' };

    await withToken(http().patch(`/v1/checkouts/${id}`), token)
      .send({ ...buyer, ...blank })
      .expect(200);
  });

  describe('with a token', () => {
    it('reads and updates it, trimming the email', async () => {
      const { id, token } = await started(await addTicket());
      const saved = await withToken(http().patch(`/v1/checkouts/${id}`), token)
        .send(buyer)
        .expect(200);

      expect(saved.body).toMatchObject({ firstName: 'Ada', email: 'ada@example.com' });

      const read = await withToken(http().get(`/v1/checkouts/${id}`), token).expect(200);

      expect(read.body).toMatchObject({ email: 'ada@example.com' });
      expect(read.body).not.toHaveProperty('token');
    });

    it('keeps a phone number and an address, tidied up', async () => {
      const { id, token } = await started(await addTicket());
      const saved = await withToken(http().patch(`/v1/checkouts/${id}`), token)
        .send({ ...buyer, phone: '+44 (0)7700-900 123', postcode: 'bs1 5tr' })
        .expect(200);

      expect(saved.body).toMatchObject({
        phone: '+4407700900123',
        addressLine1: '1 Clifton Road',
        city: 'Bristol',
        postcode: 'BS1 5TR',
        country: 'GB',
      });
    });

    it.each([
      ['a phone with letters', { phone: 'call me' }, 'phone'],
      ['a town and postcode with no first line', { addressLine1: '  ' }, 'addressLine1'],
      ['an address with no town', { city: '' }, 'city'],
      ['a UK postcode that can’t be right', { postcode: '12345' }, 'postcode'],
      ['a country that isn’t one', { country: 'XX' }, 'country'],
    ])('refuses %s, and says which field', async (_name, change, field) => {
      const { id, token } = await started(await addTicket());
      const response = await withToken(http().patch(`/v1/checkouts/${id}`), token)
        .send({ ...buyer, ...change })
        .expect(422);

      expect(JSON.stringify(response.body)).toContain(field);
    });

    it('takes any postcode format outside the UK', async () => {
      const { id, token } = await started(await addTicket());

      await withToken(http().patch(`/v1/checkouts/${id}`), token)
        .send({ ...buyer, country: 'US', postcode: '90210' })
        .expect(200);
    });

    it('answers a wrong or missing token as if it had no such checkout', async () => {
      const { id } = await started(await addTicket());
      const other = await started(await addTicket());

      await http().get(`/v1/checkouts/${id}`).expect(404);
      await withToken(http().get(`/v1/checkouts/${id}`), other.token).expect(404);
      await withToken(http().patch(`/v1/checkouts/${id}`), other.token)
        .send(buyer)
        .expect(404);
      await withToken(http().delete(`/v1/checkouts/${id}`), other.token).expect(404);
      await withToken(http().get('/v1/checkouts/not-a-uuid'), other.token).expect(404);
    });

    it('needs the age declared when a ticket has a limit', async () => {
      const { id, token, minimumAge } = await started(await addTicket({ minimumAge: 18 }));
      const call = () => withToken(http().patch(`/v1/checkouts/${id}`), token);

      expect(minimumAge).toBe(18);
      await call().send(buyer).expect(422);
      await call()
        .send({ ...buyer, ageConfirmed: true })
        .expect(200);
    });

    it('gives capacity back on cancelling, once', async () => {
      const ticket = await addTicket();
      const { id, token } = await started(ticket, 3);

      await withToken(http().delete(`/v1/checkouts/${id}`), token).expect(204);
      await withToken(http().delete(`/v1/checkouts/${id}`), token).expect(204);

      expect((await stock(ticket)).held).toBe(0);

      const read = await withToken(http().get(`/v1/checkouts/${id}`), token).expect(200);

      expect(read.body).toMatchObject({ status: 'CANCELLED' });
      await withToken(http().patch(`/v1/checkouts/${id}`), token)
        .send(buyer)
        .expect(409);
    });

    it('reads as expired once its time is up, and stops taking changes', async () => {
      const ticket = await addTicket();
      const { id, token } = await started(ticket);

      await prisma.checkout.update({
        where: { id },
        data: { expiresAt: new Date(Date.now() - 1) },
      });
      await prisma.hold.updateMany({
        where: { checkoutId: id },
        data: { expiresAt: new Date(Date.now() - 1) },
      });

      const read = await withToken(http().get(`/v1/checkouts/${id}`), token).expect(200);

      expect(read.body).toMatchObject({ status: 'EXPIRED' });
      await withToken(http().patch(`/v1/checkouts/${id}`), token)
        .send(buyer)
        .expect(409);

      await app.get(HoldsService, { strict: false }).expireDue();

      expect((await stock(ticket)).held).toBe(0);
    });
  });

  describe('options', () => {
    async function withSizes() {
      const body: unknown = (
        await as('post', `${orgPath()}/events/${event.id}/option-groups`)
          .send({
            name: 'T-shirt size',
            description: '',
            type: 'SINGLE_CHOICE',
            scope: 'PER_ITEM',
            isRequired: true,
            isSensitive: false,
            choices: [
              { id: null, name: 'Small', priceChangeMinor: 0, currency: 'GBP', capacity: 1 },
              { id: null, name: 'Large', priceChangeMinor: 300, currency: 'GBP', capacity: null },
            ],
          })
          .expect(201)
      ).body;
      const group = body as { id: string; choices: { id: string; name: string }[] };

      return {
        ticket: await addTicket({ optionGroupIds: [group.id] }),
        small: group.choices.find(({ name }) => name === 'Small')?.id ?? '',
        large: group.choices.find(({ name }) => name === 'Large')?.id ?? '',
      };
    }

    it('charges a choice, and holds its stock with the ticket', async () => {
      const { ticket, small, large } = await withSizes();
      const body: unknown = (await buy(ticket, 1, [large]).expect(201)).body;

      expect(body).toMatchObject({
        lines: [{ choices: ['Large'], unitPrice: { amountMinor: 2300 } }],
      });

      await buy(ticket, 1, [small]).expect(201);
      await buy(ticket, 1, [small]).expect(409);
      await buy(ticket, 1).expect(422);
    });

    async function addQuestion(change: object) {
      const body: unknown = (
        await as('post', `${orgPath()}/events/${event.id}/option-groups`)
          .send({
            name: 'Vehicle registration',
            description: '',
            type: 'TEXT',
            scope: 'PER_ITEM',
            isRequired: true,
            isSensitive: false,
            choices: [],
            ...change,
          })
          .expect(201)
      ).body;

      return body as { id: string; choices: { id: string; name: string }[] };
    }

    const choice = (name: string) => ({
      id: null,
      name,
      priceChangeMinor: 0,
      currency: 'GBP',
      capacity: null,
    });

    it('needs a typed answer when one is required, and splits items that differ', async () => {
      const { id: optionGroupId } = await addQuestion({});
      const ticket = await addTicket({ optionGroupIds: [optionGroupId], maxPerOrder: 4 });

      await buy(ticket).expect(422);

      const body: unknown = (
        await start([
          {
            ticketTypeId: ticket.id,
            quantity: 1,
            choiceIds: [],
            textAnswers: [{ optionGroupId, text: 'AB12 CDE' }],
          },
          {
            ticketTypeId: ticket.id,
            quantity: 1,
            choiceIds: [],
            textAnswers: [{ optionGroupId, text: 'XY34 ZZZ' }],
          },
        ]).expect(201)
      ).body;

      expect(createdCheckoutSchema.parse(body).lines.map(({ answers }) => answers)).toEqual(
        expect.arrayContaining([
          [{ question: 'Vehicle registration', answer: 'AB12 CDE' }],
          [{ question: 'Vehicle registration', answer: 'XY34 ZZZ' }],
        ]),
      );
    });

    it('sells an add-on with a ticket, and never alone', async () => {
      const parent = await addTicket();
      const addOn = await addTicket({ name: 'Parking', saleMode: 'ADD_ON', itemType: 'PARKING' });
      const line = (ticket: Ticket) => ({ ticketTypeId: ticket.id, quantity: 1, choiceIds: [] });

      await start([line(addOn)]).expect(422);

      const body: unknown = (await start([line(parent), line(addOn)]).expect(201)).body;

      expect(createdCheckoutSchema.parse(body).lines.map(({ name }) => name)).toContain('Parking');
    });

    it('lists add-ons publicly, with who they go with', async () => {
      const parent = await addTicket();

      await addTicket({
        name: 'Companion',
        saleMode: 'ADD_ON',
        parentIds: [parent.id],
        maxPerParent: 1,
      });

      const { body } = (await http()
        .get(`/v1/public/events/${event.slug}/availability`)
        .expect(200)) as {
        body: { addOns: { name: string; parentIds: string[]; maxPerParent: number }[] };
      };

      expect(body.addOns.find(({ name }) => name === 'Companion')).toMatchObject({
        parentIds: [parent.id],
        maxPerParent: 1,
      });
    });

    describe('whole-order questions', () => {
      async function checkoutAsking(change: object) {
        const group = await addQuestion({
          name: 'How did you hear about us?',
          type: 'SINGLE_CHOICE',
          scope: 'PER_ORDER',
          choices: [choice('Friends'), choice('Social media')],
          ...change,
        });
        const ticket = await addTicket({ optionGroupIds: [group.id] });
        const body: unknown = (await buy(ticket).expect(201)).body;

        return { group, checkout: createdCheckoutSchema.parse(body) };
      }

      const save = (checkout: CreatedCheckout, answers: object[]) =>
        withToken(http().patch(`/v1/checkouts/${checkout.id}`), checkout.token).send({
          ...buyer,
          answers,
        });

      it('asks them on the details step, and keeps the answer', async () => {
        const { group, checkout } = await checkoutAsking({});
        const friends = group.choices[0]?.id ?? '';

        expect(checkout.questions[0]).toMatchObject({ id: group.id, choiceIds: [], text: '' });

        const body: unknown = (
          await save(checkout, [
            { optionGroupId: group.id, choiceIds: [friends], text: '' },
          ]).expect(200)
        ).body;

        expect(body).toMatchObject({ questions: [{ id: group.id, choiceIds: [friends] }] });
      });

      it('refuses to go on without a required answer', async () => {
        const { checkout } = await checkoutAsking({});

        await save(checkout, []).expect(422);
      });

      it('refuses an answer to a question nobody asked', async () => {
        const { checkout } = await checkoutAsking({});

        await save(checkout, [
          { optionGroupId: randomUUID(), choiceIds: [], text: 'hello' },
        ]).expect(422);
      });
    });

    it('carries answers onto the order, with health data kept apart', async () => {
      const access = await addQuestion({
        name: 'Access requirements',
        type: 'MULTIPLE_CHOICE',
        isRequired: false,
        isSensitive: true,
        choices: [choice('Step-free route')],
      });
      const size = await addQuestion({
        name: 'Size',
        type: 'SINGLE_CHOICE',
        isRequired: false,
        choices: [choice('Medium')],
      });
      const source = await addQuestion({ name: 'Found us through', scope: 'PER_ORDER' });
      const ticket = await addTicket({
        kind: 'FREE',
        priceMinor: 0,
        optionGroupIds: [access.id, size.id, source.id],
      });
      const created: unknown = (
        await buy(ticket, 1, [access.choices[0]?.id ?? '', size.choices[0]?.id ?? '']).expect(201)
      ).body;
      const { id, token, lines } = createdCheckoutSchema.parse(created);

      expect(lines[0]?.choices).toEqual(['Medium']);

      await withToken(http().patch(`/v1/checkouts/${id}`), token)
        .send({
          ...buyer,
          answers: [{ optionGroupId: source.id, choiceIds: [], text: 'A friend' }],
        })
        .expect(200);
      await withToken(http().post(`/v1/checkouts/${id}/payment`), token).expect(200);

      const order = await prisma.order.findUniqueOrThrow({
        where: { checkoutId: id },
        include: { items: true, answers: { orderBy: { question: 'asc' } } },
      });

      expect(order.items[0]?.choiceNames).toEqual(['Medium']);
      expect(
        order.answers.map(({ question, answer, isSensitive, orderItemId }) => [
          question,
          answer,
          isSensitive,
          orderItemId !== null,
        ]),
      ).toEqual([
        ['Access requirements', 'Step-free route', true, true],
        ['Found us through', 'A friend', false, false],
        ['Size', 'Medium', false, true],
      ]);
    });
  });
});
