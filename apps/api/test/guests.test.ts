import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import {
  attendeeListSchema,
  guestImportPreviewSchema,
  guestImportResultSchema,
  guestListSchema,
  guestSchema,
  manifestSchema,
  orderListSchema,
  salesSummarySchema,
  type GuestView,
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
import { TicketPdfService } from '../src/modules/ticketing/application/ticket-pdf.service.js';
import { signTicket, TicketIssuer, TicketsRepository } from '../src/modules/ticketing/index.js';

import {
  addMember,
  assignToEvent,
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { EMAIL_SITE } from './support/email-site.js';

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

type Event = { id: string; slug: string };

describe('guest lists', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let owner: Account;
  let manager: Account;
  let finance: Account;
  let door: Account;
  let outsider: Account;
  let organizationId: string;
  let outsiderOrganizationId: string;
  let event: Event;
  let pass: { id: string; name: string };
  let crew: { id: string; name: string };
  let handler: OrderPaidHandler;
  const send = vi.fn<(email: OutgoingEmail) => Promise<void>>();

  const http = () => request(app.getHttpServer());
  const orgPath = () => `/v1/organizations/${organizationId}`;
  const guestsPath = () => `${orgPath()}/events/${event.id}/guests`;
  const post = (path: string, account = owner) =>
    http().post(path).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN);
  const patch = (path: string, account = owner) =>
    http().patch(path).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN);
  const get = (path: string, account = owner) => http().get(path).set('Cookie', account.cookie);

  const guest = (overrides: object = {}) => ({
    firstName: 'Nina',
    lastName: 'Simone',
    email: '',
    note: '',
    ticketTypeId: pass.id,
    quantity: 1,
    sendEmail: false,
    ...overrides,
  });

  const addGuest = async (overrides: object = {}, account = owner): Promise<GuestView> =>
    guestSchema.parse((await post(guestsPath(), account).send(guest(overrides)).expect(201)).body);

  const list = async (query = '') =>
    guestListSchema.parse((await get(`${guestsPath()}${query}`).expect(200)).body);

  const pool = (ticketTypeId: string) =>
    prisma.inventoryPool.findFirstOrThrow({
      where: { ticketTypes: { some: { ticketTypeId } }, isDedicated: true },
    });

  async function addTicket(name: string, capacity: number) {
    const category = await prisma.ticketCategory.findFirstOrThrow({ where: { eventId: event.id } });

    return (
      await post(`${orgPath()}/events/${event.id}/ticket-types`)
        .send({
          categoryId: category.id,
          name,
          description: '',
          itemType: 'ADMISSION',
          saleMode: 'STANDALONE',
          visibility: 'UNLISTED',
          kind: 'PAID',
          priceMinor: 6000,
          currency: 'GBP',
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
    ).body as { id: string; name: string };
  }

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    manager = await createAccount(app);
    finance = await createAccount(app);
    door = await createAccount(app);
    outsider = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    ({ id: outsiderOrganizationId } = await createOrganization(app, outsider));
    await addMember(app, organizationId, manager, 'event_manager');
    await addMember(app, organizationId, finance, 'finance');
    await addMember(app, organizationId, door, 'door_staff');
    await connectPayouts(app, organizationId);

    event = (
      await post(`${orgPath()}/events`)
        .send({ ...details, name: 'Guest Festival' })
        .expect(201)
    ).body as Event;
    await post(`${orgPath()}/events/${event.id}/ticket-categories`)
      .send({ name: 'General', description: '' })
      .expect(201);
    pass = await addTicket('Weekend Pass', 100);
    crew = await addTicket('Crew', 3);
    await assignToEvent(app, organizationId, event.id, door);
    await assignToEvent(app, organizationId, event.id, manager);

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

  describe('who may do what', () => {
    it('lets finance read the list and only editors change it', async () => {
      await get(guestsPath(), finance).expect(200);
      await post(guestsPath(), finance).send(guest()).expect(403);
      await post(`${guestsPath()}/imports/preview`, finance).send({ csv: 'a' }).expect(403);
      await get(guestsPath(), door).expect(403);
      await post(guestsPath(), door).send(guest()).expect(403);
    });

    it('treats another organisation’s event as missing', async () => {
      await http()
        .get(`/v1/organizations/${outsiderOrganizationId}/events/${event.id}/guests`)
        .set('Cookie', outsider.cookie)
        .expect(404);
      await get(guestsPath(), outsider).expect(404);
    });
  });

  describe('adding a guest by hand', () => {
    it('issues real tickets at no cost, drawing on the ticket’s capacity', async () => {
      const before = await pool(pass.id);
      const added = await addGuest({ quantity: 2, note: '+1 from the band' }, manager);

      expect(added).toMatchObject({
        firstName: 'Nina',
        ticketName: 'Weekend Pass',
        quantity: 2,
        status: 'ACTIVE',
        checkedIn: 0,
        isEmailed: false,
        importName: null,
        note: '+1 from the band',
      });
      expect((await pool(pass.id)).sold).toBe(before.sold + 2);

      const order = await prisma.order.findUniqueOrThrow({
        where: { id: added.id },
        include: { tickets: true, items: true },
      });

      expect(order).toMatchObject({ kind: 'GUEST', totalMinor: 0, checkoutId: null });
      expect(order.items[0]).toMatchObject({ unitPriceMinor: 0, quantity: 2 });
      expect(order.tickets).toHaveLength(2);
      expect(order.tickets.every(({ status }) => status === 'VALID')).toBe(true);
    });

    it('keeps guests out of orders and sales, and puts them in attendees and the door', async () => {
      const added = await addGuest({ firstName: 'Miles', lastName: 'Davis' });
      const orders = orderListSchema.parse(
        (await get(`${orgPath()}/events/${event.id}/orders`).expect(200)).body,
      );
      const sales = salesSummarySchema.parse(
        (await get(`${orgPath()}/events/${event.id}/sales`).expect(200)).body,
      );
      const attendees = attendeeListSchema.parse(
        (await get(`${orgPath()}/events/${event.id}/attendees?q=miles`).expect(200)).body,
      );
      const manifest = manifestSchema.parse(
        (await get(`${orgPath()}/events/${event.id}/checkin/manifest`, door).expect(200)).body,
      );

      expect(orders.items.map(({ id }) => id)).not.toContain(added.id);
      expect(sales.orderCount).toBe(0);
      expect(attendees.items).toEqual([
        expect.objectContaining({ holderName: 'Miles Davis', isGuest: true }),
      ]);
      expect(manifest.tickets).toContainEqual(
        expect.objectContaining({ holderName: 'Miles Davis', orderCode: added.orderCode }),
      );
    });

    it('admits a guest at the door with their QR code', async () => {
      const added = await addGuest({ firstName: 'Ella', lastName: 'Fitzgerald' });
      const ticket = await prisma.issuedTicket.findFirstOrThrow({ where: { orderId: added.id } });
      const credential = signTicket(
        app.get(EnvService, { strict: false }).get('TICKET_SIGNING_SECRET'),
        { eventId: event.id, ticketId: ticket.id, keyId: ticket.keyId },
      );

      expect(
        (await post(`${orgPath()}/events/${event.id}/checkin/scans`, door).send({ credential }))
          .body,
      ).toMatchObject({ outcome: 'ADMITTED' });
      expect((await list('?q=fitzgerald')).items[0]?.checkedIn).toBe(1);
    });

    it('refuses a guest the ticket has no room for, and changes nothing', async () => {
      const before = await pool(crew.id);

      await post(guestsPath())
        .send(guest({ firstName: 'Too', lastName: 'Many', ticketTypeId: crew.id, quantity: 4 }))
        .expect(409)
        .expect(({ body }) => {
          expect(body).toMatchObject({ code: 'INSUFFICIENT_CAPACITY' });
        });
      expect((await pool(crew.id)).sold).toBe(before.sold);
    });

    it('refuses someone already on the list, by email or by name', async () => {
      await addGuest({ firstName: 'Billie', lastName: 'Holiday', email: 'billie@example.com' });
      await post(guestsPath())
        .send(guest({ firstName: 'B.', email: 'BILLIE@example.com' }))
        .expect(409);
      await addGuest({ firstName: 'Count', lastName: 'Basie' });
      await post(guestsPath())
        .send(guest({ firstName: 'count', lastName: 'basie' }))
        .expect(409);
    });

    it('checks what it is given', async () => {
      await post(guestsPath())
        .send(guest({ sendEmail: true }))
        .expect(422);
      await post(guestsPath())
        .send(guest({ firstName: '=HYPERLINK("x")' }))
        .expect(422);
      await post(guestsPath())
        .send(guest({ quantity: 11 }))
        .expect(422);
      await post(guestsPath())
        .send(guest({ firstName: 'Nobody', ticketTypeId: randomUUID() }))
        .expect(422)
        .expect(({ body }) => {
          expect(body).toMatchObject({ code: 'GUEST_TICKET_NOT_ALLOWED' });
        });
    });

    it('emails the ticket only when asked to', async () => {
      const quiet = await addGuest({ firstName: 'Quiet', email: 'quiet@example.com' });
      const told = await addGuest({
        firstName: 'Told',
        email: 'told@example.com',
        sendEmail: true,
      });

      await handler.handle({ orderId: quiet.id });
      expect(send).not.toHaveBeenCalled();

      await handler.handle({ orderId: told.id });
      expect(send).toHaveBeenCalledOnce();
      expect(send.mock.calls[0]?.[0]).toMatchObject({
        to: 'told@example.com',
        subject: 'You’re on the guest list for Guest Festival',
      });
      expect(send.mock.calls[0]?.[0].text).not.toMatch(/Total/);
      expect((await list('?q=told')).items[0]?.isEmailed).toBe(true);
    });

    it('records each guest in the audit log and the order timeline', async () => {
      const added = await addGuest({ firstName: 'Audited' });
      const audit = await prisma.auditLog.findFirstOrThrow({
        where: { organizationId, action: 'GUEST_ADDED', targetId: added.id },
      });
      const timeline = await prisma.orderEvent.findMany({ where: { orderId: added.id } });

      expect(audit.after).toMatchObject({ ticket: 'Weekend Pass', quantity: '1' });
      expect(timeline.map(({ type }) => type)).toContain('GUEST_ADDED');
    });
  });

  describe('changing and revoking', () => {
    it('edits a guest with If-Match, and tells the door app', async () => {
      const added = await addGuest({ firstName: 'Old' });
      const path = `${guestsPath()}/${added.id}`;
      const body = { firstName: 'New', lastName: 'Name', email: '', note: 'Press' };
      const ticket = await prisma.issuedTicket.findFirstOrThrow({ where: { orderId: added.id } });

      await patch(path).send(body).expect(428);

      const edited = guestSchema.parse(
        (await patch(path).set('If-Match', String(added.version)).send(body).expect(200)).body,
      );

      expect(edited).toMatchObject({ firstName: 'New', note: 'Press' });
      await patch(path).set('If-Match', String(added.version)).send(body).expect(409);

      const touched = await prisma.issuedTicket.findUniqueOrThrow({ where: { id: ticket.id } });

      expect(touched.updatedAt.getTime()).toBeGreaterThan(ticket.updatedAt.getTime());
      await patch(path, finance).set('If-Match', String(edited.version)).send(body).expect(403);
    });

    it('revokes a guest, voiding tickets and giving places back', async () => {
      const added = await addGuest({ firstName: 'Revoked', quantity: 3 });
      const before = await pool(pass.id);

      await post(`${guestsPath()}/${added.id}/revoke`).expect(204);

      const tickets = await prisma.issuedTicket.findMany({ where: { orderId: added.id } });

      expect(tickets.map(({ status }) => status)).toEqual(['VOID', 'VOID', 'VOID']);
      expect((await pool(pass.id)).sold).toBe(before.sold - 3);
      expect((await list('?q=revoked')).items[0]?.status).toBe('REVOKED');
      await post(`${guestsPath()}/${added.id}/revoke`).expect(409);
      expect(
        await prisma.auditLog.count({ where: { action: 'GUEST_REVOKED', targetId: added.id } }),
      ).toBe(1);
    });

    it('keeps a guest who is already inside', async () => {
      const added = await addGuest({ firstName: 'Inside' });
      const ticket = await prisma.issuedTicket.findFirstOrThrow({ where: { orderId: added.id } });

      await post(`${orgPath()}/events/${event.id}/checkin/scans`, door)
        .send({ ticketId: ticket.id })
        .expect(200);
      await post(`${guestsPath()}/${added.id}/revoke`).expect(409);
    });

    it('sends guests to the guest list instead of refunds and cancelling', async () => {
      const added = await addGuest({ firstName: 'Not', lastName: 'Cancellable' });

      await post(`${orgPath()}/orders/${added.id}/cancel`).send({ returnToSale: true }).expect(409);
    });

    it('only finds guests on this event', async () => {
      await post(`${guestsPath()}/${randomUUID()}/revoke`).expect(404);
      await patch(`${guestsPath()}/not-an-id`)
        .set('If-Match', '1')
        .send({ firstName: 'A', lastName: '', email: '', note: '' })
        .expect(404);
    });
  });

  describe('uploading a CSV', () => {
    const preview = async (csv: string, ticketTypeId: string | null = pass.id) =>
      guestImportPreviewSchema.parse(
        (
          await post(`${guestsPath()}/imports/preview`)
            .send({ csv, fileName: 'guests.csv', ticketTypeId })
            .expect(200)
        ).body,
      );

    const confirm = (csv: string, clientKey = randomUUID(), account = owner) =>
      post(`${guestsPath()}/imports`, account).send({
        csv,
        fileName: 'press.csv',
        ticketTypeId: pass.id,
        clientKey,
        sendEmail: false,
      });

    it('offers a template whose columns it reads back', async () => {
      const template = await get(`${guestsPath()}/template`).expect(200);

      expect(template.headers['content-type']).toMatch(/text\/csv/);
      expect(template.text.split('\r\n')[0]).toBe(
        'First name,Last name,Email,Ticket,Quantity,Note',
      );
      expect((await preview(template.text)).fileProblem).toBeNull();
    });

    it('previews each row with its problems, duplicates and the capacity it needs', async () => {
      await addGuest({ firstName: 'Listed', email: 'listed@example.com' });

      const result = await preview(
        'First name,Last name,Email,Ticket,Quantity\n' +
          'Ada,Lovelace,ada.preview@guests.test,,2\n' +
          'Again,,listed@example.com,,\n' +
          ',,broken,Backstage,\n' +
          'Crew,One,,crew,4\n',
      );

      expect(result.rows.map(({ status }) => status)).toEqual([
        'READY',
        'DUPLICATE',
        'ERROR',
        'READY',
      ]);
      expect(result).toMatchObject({ ready: 2, duplicates: 1, errors: 1, tickets: 6, fits: false });
      expect(result.capacity).toContainEqual({
        ticketTypeId: crew.id,
        ticketName: 'Crew',
        needed: 4,
        available: 3,
      });
      expect(await prisma.order.count({ where: { email: 'ada.preview@guests.test' } })).toBe(0);
    });

    it('explains a file it cannot read', async () => {
      expect((await preview('Email\nada@example.com\n')).fileProblem).toMatch(/Name column/);
    });

    it('imports the ready rows once, however often it is confirmed', async () => {
      const csv =
        'Name,Email,Quantity,Note\n' +
        'Grace Hopper,grace@example.com,2,Keynote\n' +
        'Alan Turing,,1,\n' +
        ',bad,,\n';
      const clientKey = randomUUID();
      const before = await pool(pass.id);
      const first = guestImportResultSchema.parse((await confirm(csv, clientKey).expect(201)).body);
      const again = guestImportResultSchema.parse((await confirm(csv, clientKey).expect(201)).body);

      expect(first).toMatchObject({ guests: 2, tickets: 3, skipped: 1 });
      expect(again).toEqual(first);
      expect((await pool(pass.id)).sold).toBe(before.sold + 3);
      expect((await list('?q=hopper')).items[0]).toMatchObject({
        importName: 'press.csv',
        note: 'Keynote',
        quantity: 2,
      });

      const audit = await prisma.auditLog.findMany({
        where: { organizationId, action: 'GUESTS_IMPORTED', targetId: first.id },
      });

      expect(audit).toHaveLength(1);
      expect(audit[0]?.after).toMatchObject({ guests: '2', tickets: '3', skipped: '1' });
    });

    it('adds nobody twice when the same file is uploaded again', async () => {
      const csv = 'First name,Last name,Email\nKatherine,Johnson,kj@guests.test\n';

      await confirm(csv).expect(201);
      expect(guestImportResultSchema.parse((await confirm(csv).expect(201)).body)).toMatchObject({
        guests: 0,
        skipped: 1,
      });
      expect(await prisma.order.count({ where: { email: 'kj@guests.test' } })).toBe(1);
    });

    it('adds nobody when the places run out partway through', async () => {
      const crewBefore = await pool(crew.id);
      const passBefore = await pool(pass.id);
      const csv = 'First name,Ticket,Quantity\nFirst,Weekend Pass,1\nBig,Crew,4\n';

      await confirm(csv).expect(409);
      expect((await pool(crew.id)).sold).toBe(crewBefore.sold);
      expect((await pool(pass.id)).sold).toBe(passBefore.sold);
      expect(await prisma.order.count({ where: { firstName: 'Big' } })).toBe(0);
    });

    it('refuses a file with nothing to read, and an event that has ended', async () => {
      await confirm('Email\nx@example.com\n').expect(422);

      const ended = await prisma.event.create({
        data: {
          organizationId,
          name: 'Long gone',
          slug: `long-gone-${randomUUID()}`,
          status: 'PUBLISHED',
          timezone: 'Europe/London',
          description: '',
          venueName: 'Old Hall',
          venueAddress: '',
          city: 'Bristol',
        },
      });

      await prisma.occurrence.create({
        data: {
          organizationId,
          eventId: ended.id,
          startsAt: new Date('2020-01-01T18:00:00Z'),
          endsAt: new Date('2020-01-01T23:00:00Z'),
        },
      });

      await post(`${orgPath()}/events/${ended.id}/guests`)
        .send(guest())
        .expect(409)
        .expect(({ body }) => {
          expect(body).toMatchObject({ code: 'GUEST_LIST_CLOSED' });
        });
    });

    it('downloads the list with formula-looking cells escaped', async () => {
      await addGuest({ firstName: 'Plus', lastName: 'One', note: '+1 SUM(A1)' });

      const file = await get(`${guestsPath()}/export`).expect(200);

      expect(file.text).toContain("'+1 SUM(A1)");

      // A guest list is personal data, so downloading it is in the audit log (doc 09).
      const entry = await prisma.auditLog.findFirstOrThrow({
        where: { organizationId, action: 'DATA_EXPORTED' },
        orderBy: { id: 'desc' },
      });

      expect(entry.after).toMatchObject({
        export: 'guests',
        rows: String(file.text.trim().split('\r\n').length - 1),
      });
    });
  });
});
