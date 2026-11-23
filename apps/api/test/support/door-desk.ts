import { randomUUID } from 'node:crypto';

import { createdCheckoutSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { OrdersRepository } from '../../src/modules/orders/index.js';
import { signTicket, TicketIssuer } from '../../src/modules/ticketing/index.js';

import { DASHBOARD_ORIGIN, type Account } from './accounts.js';
import { buyerPayload } from './payloads.js';

type DoorDeskArgs = {
  app: () => INestApplication<App>;
  owner: () => Account;
  organizationId: () => string;
};

export type DoorEvent = { id: string; slug: string; ticketTypeId: string };

/**
 * A published free event and its tickets, made through the API as an organiser and a buyer would,
 * for tests of what happens at the door (doc 07, "Check-in"). Methods are arrows.
 */
export class DoorDesk {
  constructor(private readonly args: DoorDeskArgs) {}

  http = () => request(this.args.app().getHttpServer());

  private readonly path = (rest = '') => `/v1/organizations/${this.args.organizationId()}${rest}`;

  send = (method: 'post' | 'put' | 'patch', rest: string, account = this.args.owner()) =>
    this.http()
      [method](this.path(rest))
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

  read = (rest: string, account = this.args.owner()) =>
    this.http().get(this.path(rest)).set('Cookie', account.cookie);

  /** A published event with one free admission ticket, for a hundred unless said otherwise. */
  event = async (name: string, capacity = 100): Promise<DoorEvent> => {
    const event = (
      await this.send('post', '/events')
        .send({
          name,
          description: 'In the hall.',
          venueName: 'Utsav Party Palace',
          venueAddress: 'Jhamsikhel',
          city: 'Lalitpur',
          timezone: 'Asia/Kathmandu',
          refundPolicy: 'UP_TO_7_DAYS',
          startsAt: '2030-07-02T11:15:00.000Z',
          endsAt: '2030-07-02T16:15:00.000Z',
        })
        .expect(201)
    ).body as { id: string; slug: string; currency: string };
    const category = (
      await this.send('post', `/events/${event.id}/ticket-categories`)
        .send({ name: 'Entry', description: '' })
        .expect(201)
    ).body as { id: string };
    const ticket = (
      await this.send('post', `/events/${event.id}/ticket-types`)
        .send({
          categoryId: category.id,
          name: 'Entry',
          description: '',
          itemType: 'ADMISSION',
          saleMode: 'STANDALONE',
          visibility: 'PUBLIC',
          kind: 'FREE',
          priceMinor: 0,
          currency: event.currency,
          ownCapacity: capacity,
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
    const { version } = await this.args
      .app()
      .get(PrismaService)
      .event.findUniqueOrThrow({ where: { id: event.id } });

    await this.send('post', `/events/${event.id}/publish`)
      .set('If-Match', String(version))
      .expect(200);

    return { id: event.id, slug: event.slug, ticketTypeId: ticket.id };
  };

  /** A free order's one issued ticket, and the signed code its QR holds. */
  ticket = async ({ slug, ticketTypeId }: DoorEvent) => {
    const app = this.args.app();
    const prisma = app.get(PrismaService);
    const created = await this.http()
      .post('/v1/checkouts')
      .send({
        eventSlug: slug,
        clientKey: randomUUID(),
        deviceKey: randomUUID(),
        lines: [{ ticketTypeId, quantity: 1, choiceIds: [] }],
      })
      .expect(201);
    const { id, token } = createdCheckoutSchema.parse(created.body);
    const call = (method: 'patch' | 'post', rest = '') =>
      this.http()[method](`/v1/checkouts/${id}${rest}`).set('x-checkout-token', token);

    await call('patch')
      .send(buyerPayload({ country: 'NP', postcode: '' }))
      .expect(200);
    await call('post', '/payment').expect(200);

    const order = await prisma.order.findUniqueOrThrow({ where: { checkoutId: id } });
    const record = await app.get(OrdersRepository, { strict: false }).find(order.id);

    await app.get(TicketIssuer, { strict: false }).issue(record as never);

    const ticket = await prisma.issuedTicket.findFirstOrThrow({ where: { orderId: order.id } });

    return {
      ticket,
      credential: signTicket(app.get(EnvService, { strict: false }).get('TICKET_SIGNING_SECRET'), {
        eventId: ticket.eventId,
        ticketId: ticket.id,
        keyId: ticket.keyId,
      }),
    };
  };

  scan = (event: DoorEvent, body: object) =>
    this.send('post', `/events/${event.id}/checkin/scans`).send(body);

  sync = (event: DoorEvent, deviceId: string, scans: object[]) =>
    this.send('post', `/events/${event.id}/checkin/sync`).send({ deviceId, scans });

  stats = async (event: DoorEvent) =>
    (await this.read(`/events/${event.id}/checkin/stats`).expect(200)).body as {
      admitted: number;
      arrived: number;
    };
}
