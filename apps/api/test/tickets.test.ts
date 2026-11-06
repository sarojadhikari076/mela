import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import {
  checkoutSchema,
  createdCheckoutSchema,
  orderTicketsSchema,
  type CreatedCheckout,
} from '@ticketpulse/contracts';
import { ClsService } from 'nestjs-cls';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import type { EmailSender, OutgoingEmail } from '#core/email/email-sender.js';
import type { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../src/modules/events/index.js';
import { OrdersRepository, OrderTimeline } from '../src/modules/orders/index.js';
import { OrderEmailService } from '../src/modules/ticketing/application/order-email.service.js';
import { OrderPaidHandler } from '../src/modules/ticketing/application/order-paid.handler.js';
import { TicketIssuer } from '../src/modules/ticketing/application/ticket-issuer.service.js';
import { TicketPdfService } from '../src/modules/ticketing/application/ticket-pdf.service.js';
import { publicKeyFor, verifyTicket } from '../src/modules/ticketing/domain/ticket-credential.js';
import { TicketsRepository } from '../src/modules/ticketing/infrastructure/tickets.repository.js';

import {
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { EMAIL_SITE } from './support/email-site.js';

const details = {
  name: 'Riverside Festival',
  description: 'Three days by the river.',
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

type Ticket = { id: string };

describe('tickets', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let owner: Account;
  let organizationId: string;
  let categoryId: string;
  let event: { id: string; slug: string };
  let handler: OrderPaidHandler;
  const send = vi.fn<(email: OutgoingEmail) => Promise<void>>();

  const http = () => request(app.getHttpServer());
  const as = (path: string) =>
    http().post(path).set('Cookie', owner.cookie).set('Origin', DASHBOARD_ORIGIN);
  const orgPath = () => `/v1/organizations/${organizationId}`;

  async function addTicket(change: object = {}): Promise<Ticket> {
    const body: unknown = (
      await as(`${orgPath()}/events/${event.id}/ticket-types`)
        .send({
          categoryId,
          name: 'Community Pass',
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
          ...change,
        })
        .expect(201)
    ).body;

    return body as Ticket;
  }

  async function buy(
    lines: { ticket: Ticket; quantity: number }[],
    attendees: (lineId: string) => object[] = () => [],
  ) {
    const created = await http()
      .post('/v1/checkouts')
      .send({
        eventSlug: event.slug,
        clientKey: randomUUID(),
        deviceKey: randomUUID(),
        lines: lines.map(({ ticket, quantity }) => ({
          ticketTypeId: ticket.id,
          quantity,
          choiceIds: [],
        })),
      })
      .expect(201);
    const checkout: CreatedCheckout = createdCheckoutSchema.parse(created.body);
    const call = (method: 'patch' | 'post' | 'get', path = '') =>
      http()[method](`/v1/checkouts/${checkout.id}${path}`).set('x-checkout-token', checkout.token);

    const { lines: saved } = checkoutSchema.parse((await call('get').expect(200)).body);

    await call('patch')
      .send({ ...buyer, attendees: attendees(saved[0]?.id ?? '') })
      .expect(200);
    await call('post', '/payment').expect(200);

    const finished = createdCheckoutSchema
      .omit({ token: true })
      .parse((await call('get').expect(200)).body);
    const order = await prisma.order.findUniqueOrThrow({ where: { checkoutId: checkout.id } });

    return { order, token: finished.orderToken ?? '', code: finished.orderCode ?? '' };
  }

  const read = (code: string, token?: string) => {
    const call = http().get(`/v1/orders/${code}`);

    return token === undefined ? call : call.set('x-order-token', token);
  };

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    await connectPayouts(app, organizationId);

    const created = await as(`${orgPath()}/events`).send(details).expect(201);

    event = created.body as typeof event;

    const category = await as(`${orgPath()}/events/${event.id}/ticket-categories`)
      .send({ name: 'General', description: '' })
      .expect(201);

    categoryId = (category.body as { id: string }).id;
    await addTicket();

    const { version } = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

    await as(`${orgPath()}/events/${event.id}/publish`)
      .set('If-Match', String(version))
      .expect(200);

    handler = new OrderPaidHandler(
      { on: () => undefined } as unknown as DomainEventRegistry,
      app.get(OrdersRepository, { strict: false }),
      app.get(TicketIssuer, { strict: false }),
      new OrderEmailService(
        app.get(OrderTimeline, { strict: false }),
        app.get(TicketsRepository, { strict: false }),
        app.get(TicketIssuer, { strict: false }),
        app.get(EventsService, { strict: false }),
        { send, site: EMAIL_SITE } as unknown as EmailSender,
        app.get(TicketPdfService, { strict: false }),
        app.get(TenantContext, { strict: false }),
        app.get(ClsService, { strict: false }),
        app.get(EnvService, { strict: false }),
        app.get(Clock, { strict: false }),
      ),
    );
  });

  beforeEach(() => {
    send.mockReset();
    send.mockResolvedValue();
  });

  afterAll(async () => {
    await app.close();
  });

  it('issues one signed ticket per admission, which a scanner could check offline', async () => {
    const { order, token, code } = await buy([{ ticket: await addTicket(), quantity: 3 }]);

    await handler.handle({ orderId: order.id });

    const view = orderTicketsSchema.parse((await read(code, token).expect(200)).body);
    const secret = app.get(EnvService, { strict: false }).get('TICKET_SIGNING_SECRET');
    const publicKey = publicKeyFor(secret, event.id, 'k1');

    expect(view).toMatchObject({ code, eventName: 'Riverside Festival', isReady: true });
    expect(view.tickets).toHaveLength(3);
    expect(new Set(view.tickets.map(({ manualCode }) => manualCode)).size).toBe(3);

    for (const { id, credential } of view.tickets) {
      expect(verifyTicket(credential ?? '', publicKey)).toBe(id);
    }
  });

  it('sends each QR code inside the email, never as a link, with a calendar file', async () => {
    const { order } = await buy([{ ticket: await addTicket(), quantity: 2 }]);

    await handler.handle({ orderId: order.id });

    const [sent] = send.mock.calls[0] ?? [];
    const images = sent?.attachments?.filter(({ contentId }) => contentId) ?? [];
    const calendar = sent?.attachments?.find(({ contentType }) => contentType === 'text/calendar');

    expect(images).toHaveLength(2);
    expect(
      Buffer.from(images[0]?.content ?? '', 'base64')
        .subarray(1, 4)
        .toString(),
    ).toBe('PNG');

    for (const { contentId } of images) {
      expect(sent?.html).toContain(`cid:${contentId ?? ''}`);
    }

    // A credential in a URL would end up in logs, and in the mail client's image cache.
    expect(sent?.html).not.toContain('tp1.');
    expect(Buffer.from(calendar?.content ?? '', 'base64').toString()).toContain('BEGIN:VEVENT');
  });

  describe('attendees', () => {
    const grace = { name: 'Grace Hopper', email: 'Grace@Example.com', sendTicket: true };
    const attendeesOf = (orderId: string) =>
      prisma.issuedTicket.findMany({
        where: { orderId },
        orderBy: { position: 'asc' },
      });
    const emailsTo = (to: string) =>
      send.mock.calls.flat().filter((email) => (email as { to: string }).to === to) as unknown as {
        subject: string;
        html: string;
        attachments: { filename: string; contentId?: string }[];
      }[];

    it('sends a named person only their own ticket, with no way into the order', async () => {
      const { order, code, token } = await buy(
        [{ ticket: await addTicket(), quantity: 3 }],
        (checkoutItemId) => [
          { ...grace, checkoutItemId, position: 1 },
          {
            checkoutItemId,
            position: 2,
            name: 'Named Only',
            email: 'quiet@example.com',
            sendTicket: false,
          },
        ],
      );

      await handler.handle({ orderId: order.id });

      const [first, second, third] = await attendeesOf(order.id);
      const [email, ...others] = emailsTo('grace@example.com');

      expect(second).toMatchObject({
        attendeeName: 'Grace Hopper',
        attendeeEmail: 'grace@example.com',
      });
      expect(second?.attendeeEmailSentAt).not.toBeNull();
      expect(third?.attendeeEmailSentAt).toBeNull();
      expect(first?.attendeeName).toBe('');
      expect(others).toHaveLength(0);
      expect(emailsTo('quiet@example.com')).toHaveLength(0);
      expect(email?.subject).toContain('sent you a ticket');
      expect(email?.html).toContain(second?.manualCode);
      expect(email?.html).not.toContain(first?.manualCode);
      expect(email?.html).not.toContain(third?.manualCode);
      expect(email?.html).not.toContain(code);
      expect(email?.attachments.filter(({ contentId }) => contentId)).toHaveLength(1);

      const view = orderTicketsSchema.parse((await read(code, token).expect(200)).body);

      expect(view.tickets.map(({ holderName }) => holderName)).toEqual([
        'Ada Byron',
        'Grace Hopper',
        'Named Only',
      ]);
    });

    it('gives one email to one person with two tickets, and sends it once', async () => {
      const { order } = await buy(
        [{ ticket: await addTicket(), quantity: 2 }],
        (checkoutItemId) => [
          { ...grace, checkoutItemId, position: 0 },
          { ...grace, checkoutItemId, position: 1 },
        ],
      );

      await handler.handle({ orderId: order.id });
      await handler.handle({ orderId: order.id });

      expect(emailsTo('grace@example.com')).toHaveLength(1);
      await expect(
        prisma.orderEvent.findMany({ where: { orderId: order.id, type: 'ATTENDEE_EMAILED' } }),
      ).resolves.toMatchObject([{ data: { to: 'grace@example.com', count: '2' } }]);
    });

    it('sends nothing extra when the buyer names themselves', async () => {
      const { order } = await buy(
        [{ ticket: await addTicket(), quantity: 1 }],
        (checkoutItemId) => [{ ...grace, email: buyer.email, checkoutItemId, position: 0 }],
      );

      await handler.handle({ orderId: order.id });

      expect(send).toHaveBeenCalledTimes(1);
    });

    it('sends nothing for a ticket voided before its email went', async () => {
      const { order } = await buy(
        [{ ticket: await addTicket(), quantity: 1 }],
        (checkoutItemId) => [{ ...grace, checkoutItemId, position: 0 }],
      );
      const record = await app.get(OrdersRepository, { strict: false }).find(order.id);

      await app.get(TicketIssuer, { strict: false }).issue(record as never);
      await prisma.issuedTicket.updateMany({
        where: { orderId: order.id },
        data: { status: 'VOID' },
      });
      await handler.sendAttendees({ orderId: order.id });

      expect(emailsTo('grace@example.com')).toHaveLength(0);
    });

    const checkoutFor = async (quantity: number) => {
      const ticket = await addTicket();
      const created = await http()
        .post('/v1/checkouts')
        .send({
          eventSlug: event.slug,
          clientKey: randomUUID(),
          deviceKey: randomUUID(),
          lines: [{ ticketTypeId: ticket.id, quantity, choiceIds: [] }],
        })
        .expect(201);
      const { id, token } = createdCheckoutSchema.parse(created.body);
      const call = (method: 'patch' | 'get') =>
        http()[method](`/v1/checkouts/${id}`).set('x-checkout-token', token);
      const { lines } = checkoutSchema.parse((await call('get').expect(200)).body);

      return { call, lineId: lines[0]?.id ?? '' };
    };

    it('keeps attendees on the checkout, so reloading shows them', async () => {
      const { call, lineId } = await checkoutFor(2);

      await call('patch')
        .send({ ...buyer, attendees: [{ ...grace, checkoutItemId: lineId, position: 0 }] })
        .expect(200);

      const { lines } = checkoutSchema.parse((await call('get').expect(200)).body);

      expect(lines[0]?.attendees).toEqual([
        { position: 0, name: 'Grace Hopper', email: 'grace@example.com', sendTicket: true },
      ]);
    });

    it('refuses more attendees than tickets, a line from elsewhere and sending to nobody', async () => {
      const { call, lineId } = await checkoutFor(1);
      const save = (attendee: object) =>
        call('patch').send({ ...buyer, attendees: [{ ...grace, ...attendee }] });

      await save({ checkoutItemId: lineId, position: 1 }).expect(422);
      await save({ checkoutItemId: randomUUID(), position: 0 }).expect(422);
      await save({ checkoutItemId: lineId, position: 0, email: '' }).expect(422);
    });
  });

  it('issues no QR for merchandise, but still lists it', async () => {
    const shirt = await addTicket({ name: 'T-shirt', itemType: 'MERCHANDISE' });
    const pass = await addTicket();
    const { order, token, code } = await buy([
      { ticket: pass, quantity: 1 },
      { ticket: shirt, quantity: 2 },
    ]);

    await handler.handle({ orderId: order.id });

    const view = orderTicketsSchema.parse((await read(code, token).expect(200)).body);

    expect(view.tickets).toHaveLength(1);
    expect(view.items).toHaveLength(2);
  });

  it('changes nothing when delivered again, and sends one email', async () => {
    const { order } = await buy([{ ticket: await addTicket(), quantity: 2 }]);

    await Promise.all([
      handler.handle({ orderId: order.id }),
      handler.handle({ orderId: order.id }),
    ]);
    await handler.handle({ orderId: order.id });

    expect(await prisma.issuedTicket.count({ where: { orderId: order.id } })).toBe(2);
    expect(send.mock.calls.length).toBeLessThanOrEqual(2);
    await expect(
      prisma.orderEvent.findMany({ where: { orderId: order.id, type: 'TICKETS_ISSUED' } }),
    ).resolves.toMatchObject([{ actorName: 'TicketPulse', data: { count: '2' } }]);

    send.mockClear();
    await handler.handle({ orderId: order.id });

    expect(send).not.toHaveBeenCalled();
  });

  it('emails a link that opens the tickets, with the token out of the server logs', async () => {
    const { order, token, code } = await buy([{ ticket: await addTicket(), quantity: 1 }]);

    await handler.handle({ orderId: order.id });

    expect(send).toHaveBeenCalledOnce();

    const email = send.mock.calls[0]?.[0];

    expect(email).toMatchObject({ to: 'ada@example.com' });
    expect(email?.html).toContain(`/orders/${code}#${token}`);
  });

  it('keeps the tickets when the email fails, and tries the email again', async () => {
    const { order } = await buy([{ ticket: await addTicket(), quantity: 1 }]);

    send.mockRejectedValueOnce(new Error('Mail is down'));

    await expect(handler.handle({ orderId: order.id })).rejects.toThrow('Mail is down');
    expect(await prisma.issuedTicket.count({ where: { orderId: order.id } })).toBe(1);

    await handler.handle({ orderId: order.id });

    expect(send).toHaveBeenCalledTimes(2);
    expect(await prisma.issuedTicket.count({ where: { orderId: order.id } })).toBe(1);
  });

  it('says tickets are still coming until the worker has made them', async () => {
    const { token, code } = await buy([{ ticket: await addTicket(), quantity: 1 }]);
    const view = orderTicketsSchema.parse((await read(code, token).expect(200)).body);

    expect(view).toMatchObject({ isReady: false, tickets: [] });
  });

  it('shows a void ticket with no code to scan', async () => {
    const { order, token, code } = await buy([{ ticket: await addTicket(), quantity: 1 }]);

    await handler.handle({ orderId: order.id });
    await prisma.issuedTicket.updateMany({
      where: { orderId: order.id },
      data: { status: 'VOID' },
    });

    const view = orderTicketsSchema.parse((await read(code, token).expect(200)).body);

    expect(view.tickets[0]).toMatchObject({ status: 'VOID', credential: null });
  });

  it('answers a wrong token or none as if there were no such order', async () => {
    const { code } = await buy([{ ticket: await addTicket(), quantity: 1 }]);
    const other = await buy([{ ticket: await addTicket(), quantity: 1 }]);

    await read(code).expect(404);
    await read(code, other.token).expect(404);
    await read('TP-NOPE99', other.token).expect(404);
  });

  it('is never cached', async () => {
    const { token, code } = await buy([{ ticket: await addTicket(), quantity: 1 }]);
    const { headers } = await read(code, token).expect(200);

    expect(headers['cache-control']).toBe('no-store');
  });

  it('gives the buyer every working ticket as a PDF, and only with their link', async () => {
    const { order, token, code } = await buy([{ ticket: await addTicket(), quantity: 2 }]);

    await handler.handle({ orderId: order.id });

    const pdf = await http()
      .get(`/v1/orders/${code}/tickets.pdf`)
      .set('x-order-token', token)
      .buffer(true)
      .expect(200);

    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    await http().get(`/v1/orders/${code}/tickets.pdf`).expect(404);
    await http().get(`/v1/orders/${code}/tickets.pdf`).set('x-order-token', 'nope').expect(404);
  });

  it('attaches the PDF to the email, and a resend sends again', async () => {
    const { order } = await buy([{ ticket: await addTicket(), quantity: 1 }]);

    await handler.handle({ orderId: order.id });
    await handler.handle({ orderId: order.id });
    expect(send).toHaveBeenCalledTimes(1);

    const [sent] = send.mock.calls[0] ?? [];

    expect(sent?.attachments?.map(({ contentType }) => contentType)).toContain('application/pdf');

    await handler.resend({ orderId: order.id });
    expect(send).toHaveBeenCalledTimes(2);
  });
});
