import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import {
  createdCheckoutSchema,
  doorEventListSchema,
  eventListSchema,
  gateListSchema,
  type DoorEventList,
} from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { EnvService } from '../src/core/config/env.service.js';
import { PrismaService } from '../src/core/database/prisma.service.js';
import { OrdersRepository } from '../src/modules/orders/index.js';
import { signTicket, TicketsRepository } from '../src/modules/ticketing/index.js';
import {
  addMember,
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

const details = {
  description: 'By the river.',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  refundPolicy: 'UP_TO_7_DAYS',
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};
const buyer = {
  firstName: 'Ada',
  lastName: 'Byron',
  email: 'ada@example.com',
  phone: '07700 900123',
  addressLine1: '1 Clifton Road',
  addressLine2: '',
  city: 'Bristol',
  postcode: 'BS1 5TR',
  country: 'GB',
  ageConfirmed: false,
  answers: [],
  attendees: [],
};

type Event = { id: string; slug: string; name: string };

describe('door staff and gates', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let owner: Account;
  let manager: Account;
  let finance: Account;
  let door: Account;
  let outsider: Account;
  let organizationId: string;
  let festival: Event;
  let other: Event;
  let general: { id: string };
  let vip: { id: string };

  const http = () => request(app.getHttpServer());
  const orgPath = () => `/v1/organizations/${organizationId}`;
  const send = (method: 'post' | 'patch' | 'put' | 'delete', path: string, account = owner) =>
    http()[method](path).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN);
  const get = (path: string, account = owner) => http().get(path).set('Cookie', account.cookie);

  async function createEvent(name: string): Promise<Event> {
    const event = (
      await send('post', `${orgPath()}/events`)
        .send({ ...details, name })
        .expect(201)
    ).body as Event;
    const category = await send('post', `${orgPath()}/events/${event.id}/ticket-categories`)
      .send({ name: 'General', description: '' })
      .expect(201);

    await addTicket(event, (category.body as { id: string }).id, 'Day Pass');

    const { version } = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

    await send('post', `${orgPath()}/events/${event.id}/publish`)
      .set('If-Match', String(version))
      .expect(200);

    return event;
  }

  async function addTicket(event: Event, categoryId: string, name: string) {
    return (
      await send('post', `${orgPath()}/events/${event.id}/ticket-types`)
        .send({
          categoryId,
          name,
          description: '',
          itemType: 'ADMISSION',
          saleMode: 'STANDALONE',
          visibility: 'PUBLIC',
          kind: 'FREE',
          priceMinor: 0,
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
        .expect(201)
    ).body as { id: string };
  }

  /** A free order with an issued ticket, and what its QR code holds. */
  async function ticketFor(event: Event, ticketTypeId: string) {
    const created = await http()
      .post('/v1/checkouts')
      .send({
        eventSlug: event.slug,
        clientKey: randomUUID(),
        lines: [{ ticketTypeId, quantity: 1, choiceIds: [] }],
      })
      .expect(201);
    const { id, token } = createdCheckoutSchema.parse(created.body);
    const call = (method: 'patch' | 'post', path = '') =>
      http()[method](`/v1/checkouts/${id}${path}`).set('x-checkout-token', token);

    await call('patch').send(buyer).expect(200);
    await call('post', '/payment').expect(200);

    const order = await prisma.order.findUniqueOrThrow({ where: { checkoutId: id } });
    const record = await app.get(OrdersRepository, { strict: false }).find(order.id);

    await app.get(TicketsRepository, { strict: false }).issue(record as never);

    const ticket = await prisma.issuedTicket.findFirstOrThrow({ where: { orderId: order.id } });

    return {
      ticket,
      credential: signTicket(app.get(EnvService, { strict: false }).get('TICKET_SIGNING_SECRET'), {
        eventId: ticket.eventId,
        ticketId: ticket.id,
        keyId: ticket.keyId,
      }),
    };
  }

  const gate = async (event: Event, name: string, ticketTypeIds: string[] = []) =>
    (
      await send('post', `${orgPath()}/events/${event.id}/gates`)
        .send({ name, ticketTypeIds })
        .expect(201)
    ).body as { id: string; name: string };

  const assign = (event: Event, account: Account, gateIds: string[], by = manager) =>
    send('put', `${orgPath()}/events/${event.id}/staff/${account.id}`, by).send({ gateIds });

  const doorEvents = async (account = door): Promise<DoorEventList> =>
    doorEventListSchema.parse((await get(`${orgPath()}/checkin/events`, account).expect(200)).body);

  const scan = (event: Event, body: object, account = door) =>
    send('post', `${orgPath()}/events/${event.id}/checkin/scans`, account).send(body);

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    manager = await createAccount(app);
    finance = await createAccount(app);
    door = await createAccount(app);
    outsider = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    await createOrganization(app, outsider);
    await addMember(app, organizationId, manager, 'event_manager');
    await addMember(app, organizationId, finance, 'finance');
    await addMember(app, organizationId, door, 'door_staff');
    await connectPayouts(app, organizationId);

    festival = await createEvent('Gate Festival');
    other = await createEvent('Not Your Night');

    const category = await prisma.ticketCategory.findFirstOrThrow({
      where: { eventId: festival.id },
    });

    general = await prisma.ticketType.findFirstOrThrow({ where: { eventId: festival.id } });
    vip = await addTicket(festival, category.id, 'VIP Pass');
  });

  afterAll(async () => {
    await app.close();
  });

  it('shows door staff no events until someone assigns them', async () => {
    const events = eventListSchema.parse((await get(`${orgPath()}/events`, door).expect(200)).body);

    expect(events.items).toEqual([]);
    expect((await doorEvents()).items).toEqual([]);
    await get(`${orgPath()}/events/${festival.id}`, door).expect(404);
    await get(`${orgPath()}/events/${festival.id}/ticket-types`, door).expect(404);
    await get(`${orgPath()}/events/${festival.id}/checkin/stats`, door).expect(404);
  });

  it('lets a manager assign door staff, and only door staff', async () => {
    await assign(festival, finance, []).expect(422);
    await assign(festival, door, [], finance).expect(403);
    await assign(festival, door, [], door).expect(403);
    await assign(festival, door, [randomUUID()]).expect(404);
    await assign(festival, door, []).expect(200);

    const events = eventListSchema.parse((await get(`${orgPath()}/events`, door).expect(200)).body);

    expect(events.items.map(({ id }) => id)).toEqual([festival.id]);
    expect((await doorEvents()).items.map(({ id }) => id)).toEqual([festival.id]);
    await get(`${orgPath()}/events/${festival.id}`, door).expect(200);
    await get(`${orgPath()}/events/${other.id}`, door).expect(404);
    await get(`${orgPath()}/events/${other.id}/ticket-types`, door).expect(404);

    const { credential } = await ticketFor(
      other,
      (
        await prisma.ticketType.findFirstOrThrow({
          where: { eventId: other.id },
        })
      ).id,
    );

    await scan(other, { credential }).expect(404);
    expect((await scan(festival, { credential }).expect(200)).body).toMatchObject({
      outcome: 'WRONG_EVENT',
    });

    const audit = await prisma.auditLog.findFirst({
      where: { organizationId, action: 'EVENT_STAFF_ASSIGNED' },
    });

    expect(audit?.after).toMatchObject({ person: door.email });
  });

  it('keeps door staff to their gates, and each gate to its tickets', async () => {
    const main = await gate(festival, 'Main gate');
    const lounge = await gate(festival, 'VIP lounge', [vip.id]);

    await send('post', `${orgPath()}/events/${festival.id}/gates`)
      .send({ name: 'Main Gate', ticketTypeIds: [] })
      .expect(409);
    await send('post', `${orgPath()}/events/${festival.id}/gates`, door)
      .send({ name: 'Side door', ticketTypeIds: [] })
      .expect(403);

    await assign(festival, door, [main.id]).expect(200);
    expect((await doorEvents()).items[0]?.gates).toEqual([{ id: main.id, name: 'Main gate' }]);
    expect(
      (await doorEvents(owner)).items.find(({ id }) => id === festival.id)?.gates,
    ).toHaveLength(2);

    const { credential } = await ticketFor(festival, general.id);

    await scan(festival, { credential }).expect(422);
    await scan(festival, { credential, gateId: lounge.id }).expect(403);
    expect(
      (await scan(festival, { credential, gateId: lounge.id }, owner).expect(200)).body,
    ).toMatchObject({ outcome: 'WRONG_GATE', allowedGateNames: ['Main gate'] });
    expect((await scan(festival, { credential, gateId: main.id }).expect(200)).body).toMatchObject({
      outcome: 'ADMITTED',
    });

    const vipTicket = await ticketFor(festival, vip.id);

    expect(
      (
        await scan(festival, { credential: vipTicket.credential, gateId: lounge.id }, owner).expect(
          200,
        )
      ).body,
    ).toMatchObject({ outcome: 'ADMITTED' });
    expect(
      (await scan(festival, { credential: vipTicket.credential, gateId: main.id }).expect(200))
        .body,
    ).toMatchObject({ outcome: 'ALREADY_ADMITTED', firstAdmission: { gateName: 'VIP lounge' } });

    const stats = (await get(`${orgPath()}/events/${festival.id}/checkin/stats`, door).expect(200))
      .body as { admitted: number; byGate: { name: string; admitted: number }[] };

    expect(stats.admitted).toBe(2);
    expect(stats.byGate).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'Main gate', admitted: 1 }),
        expect.objectContaining({ name: 'VIP lounge', admitted: 1 }),
      ]),
    );
  });

  it('answers a repeated scan as it first did', async () => {
    const main = (await doorEvents()).items[0]?.gates[0]?.id ?? '';
    const { credential } = await ticketFor(festival, general.id);
    const clientId = randomUUID();

    const first = await scan(festival, { credential, gateId: main, clientId }).expect(200);
    const again = await scan(festival, { credential, gateId: main, clientId }).expect(200);

    expect(first.body).toMatchObject({ outcome: 'ADMITTED' });
    expect(again.body).toMatchObject({ outcome: 'ADMITTED' });
    await expect(prisma.scan.count({ where: { clientId } })).resolves.toBe(1);
  });

  it('closes a gate, and takes it off whoever was assigned to it', async () => {
    const side = await gate(festival, 'Side door');

    await assign(festival, door, [side.id]).expect(200);
    await send('delete', `${orgPath()}/events/${festival.id}/gates/${side.id}`).expect(204);

    const assigned = await prisma.eventStaff.findFirstOrThrow({
      where: { eventId: festival.id, userId: door.id },
    });

    expect(assigned.gateIds).toEqual([]);

    const { credential } = await ticketFor(festival, general.id);

    await scan(festival, { credential, gateId: side.id }, owner).expect(404);
    const { items } = gateListSchema.parse(
      (await get(`${orgPath()}/events/${festival.id}/gates`, door).expect(200)).body,
    );

    expect(items.map(({ id }) => id)).not.toContain(side.id);
  });

  it('keeps everything to the organisation', async () => {
    await get(`/v1/organizations/${organizationId}/events/${festival.id}/staff`, outsider).expect(
      404,
    );
    await send('put', `${orgPath()}/events/${festival.id}/staff/${outsider.id}`)
      .send({ gateIds: [] })
      .expect(422);
  });

  it('takes away door access when someone leaves the team', async () => {
    const member = await prisma.member.findFirstOrThrow({
      where: { organizationId, userId: door.id },
    });

    await send('delete', `${orgPath()}/members/${member.id}`).expect(204);
    await expect(prisma.eventStaff.count({ where: { userId: door.id } })).resolves.toBe(0);
    await get(`${orgPath()}/checkin/events`, door).expect(404);
  });
});
