import { randomUUID } from 'node:crypto';

import {
  createdCheckoutSchema,
  doorEventListSchema,
  eventListSchema,
  gateListSchema,
  manifestSchema,
  type DoorEventList,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { OrdersRepository } from '../src/modules/orders/index.js';
import { signTicket, TicketIssuer } from '../src/modules/ticketing/index.js';

import {
  addMember,
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { buyerPayload } from './support/payloads.js';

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
const buyer = buyerPayload();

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

  async function addTicket(
    event: Event,
    categoryId: string,
    name: string,
    window: { validFrom: string | null; validUntil: string | null } = {
      validFrom: null,
      validUntil: null,
    },
  ) {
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
          ...window,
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
        deviceKey: randomUUID(),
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

    // Managers work their assigned events (doc 03), and this one runs both doors.
    for (const event of [festival, other]) {
      await send('put', `${orgPath()}/events/${event.id}/staff/${manager.id}`).send({
        gateIds: [],
      });
    }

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
      where: {
        organizationId,
        action: 'EVENT_STAFF_ASSIGNED',
        after: { path: ['person'], equals: door.email },
      },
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

  it('closes two gates at once without either putting the other back', async () => {
    const east = await gate(festival, 'East door');
    const west = await gate(festival, 'West door');

    await assign(festival, door, [east.id, west.id]).expect(200);
    await Promise.all(
      [east, west].map(({ id }) =>
        send('delete', `${orgPath()}/events/${festival.id}/gates/${id}`).expect(204),
      ),
    );

    const assigned = await prisma.eventStaff.findFirstOrThrow({
      where: { eventId: festival.id, userId: door.id },
    });

    expect(assigned.gateIds).toEqual([]);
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

  describe('offline', () => {
    const manifestOf = async (since?: string, account = door) =>
      manifestSchema.parse(
        (
          await get(
            `${orgPath()}/events/${festival.id}/checkin/manifest${since ? `?since=${encodeURIComponent(since)}` : ''}`,
            account,
          ).expect(200)
        ).body,
      );
    const sync = (scans: object[], account = door) =>
      send('post', `${orgPath()}/events/${festival.id}/checkin/sync`, account).send({
        deviceId: 'gate-phone-1',
        scans,
      });
    const offlineScan = (ticketId: string, gateId: string, change: object = {}) => ({
      clientId: randomUUID(),
      ticketId,
      gateId,
      method: 'QR',
      scannedAt: new Date(Date.now() - 60_000).toISOString(),
      ...change,
    });

    describe('in pages (decision 568)', () => {
      const pageOf = async (query: string) =>
        manifestSchema.parse(
          (
            await get(`${orgPath()}/events/${festival.id}/checkin/manifest?${query}`, door).expect(
              200,
            )
          ).body,
        );

      it('carries every ticket exactly once across pages, and stops', async () => {
        const full = await manifestOf();
        const seen: string[] = [];
        let query = 'limit=1';
        let pages = 0;

        for (;;) {
          const page = await pageOf(query);

          seen.push(...page.tickets.map(({ id }) => id));
          pages += 1;

          if (page.next === undefined) {
            break;
          }

          query = `limit=1&afterTicket=${page.next.afterTicket ?? ''}&afterScan=${page.next.afterScan ?? ''}`;
          expect(pages).toBeLessThan(full.tickets.length + 5);
        }

        expect(seen.toSorted()).toEqual(full.tickets.map(({ id }) => id).toSorted());
        expect(new Set(seen).size).toBe(seen.length);
        expect(pages).toBeGreaterThan(1);
      });

      it('says nothing about pages to an app that never asked for them', async () => {
        expect((await manifestOf()).next).toBeUndefined();
      });

      it('has no next once everything fits in one page', async () => {
        const page = await pageOf('limit=5000');

        expect(page.next).toBeUndefined();
        expect(page.tickets.length).toBeGreaterThan(0);
      });

      it('refuses a page size past the cap, and a cursor that is no id', async () => {
        await get(`${orgPath()}/events/${festival.id}/checkin/manifest?limit=5001`, door).expect(
          422,
        );
        await get(
          `${orgPath()}/events/${festival.id}/checkin/manifest?afterTicket=nope`,
          door,
        ).expect(422);
      });
    });

    it('holds what a scanner needs, and nothing it should not have', async () => {
      const full = await manifestOf();

      expect(full.isFull).toBe(true);
      expect(full.keys).toEqual([expect.objectContaining({ keyId: 'k1' })]);
      expect(full.tickets.length).toBeGreaterThan(0);
      expect(full.tickets[0]).toMatchObject({ holderName: 'Ada Byron', status: 'VALID' });
      expect(full.event.gates.map(({ name }) => name)).toEqual(['Main gate', 'VIP lounge']);
      expect(full.gates.length).toBeGreaterThan(1);
      expect(Date.parse(full.validUntil)).toBeGreaterThan(Date.parse(full.event.endsAt));

      const text = JSON.stringify(full);

      expect(text).not.toContain(buyer.email);
      expect(text).not.toContain(buyer.phone);
      expect(text).not.toContain('Minor');
      await get(`${orgPath()}/events/${other.id}/checkin/manifest`, door).expect(404);
      await get(`${orgPath()}/events/${festival.id}/checkin/manifest`, finance).expect(403);
    });

    it('sends only what changed since the cursor, undone entries included', async () => {
      const { cursor } = await manifestOf();
      const main = (await manifestOf()).event.gates[0]?.id ?? '';
      const { ticket, credential } = await ticketFor(festival, general.id);

      await scan(festival, { credential, gateId: main }).expect(200);

      const changed = await manifestOf(cursor);

      expect(changed.isFull).toBe(false);
      expect(changed.tickets.map(({ id }) => id)).toContain(ticket.id);
      expect(changed.admissions).toContainEqual(
        expect.objectContaining({ ticketId: ticket.id, isLive: true, gateId: main }),
      );

      await send(
        'post',
        `${orgPath()}/events/${festival.id}/checkin/tickets/${ticket.id}/undo`,
      ).expect(204);

      expect((await manifestOf(cursor)).admissions).toContainEqual(
        expect.objectContaining({ ticketId: ticket.id, isLive: false }),
      );
    });

    it('lets in what was scanned offline, once, however often it is sent', async () => {
      const main = (await manifestOf()).event.gates[0]?.id ?? '';
      const { ticket } = await ticketFor(festival, general.id);
      const offline = offlineScan(ticket.id, main);

      const first = await sync([offline]).expect(200);
      const again = await sync([offline]).expect(200);

      expect(first.body).toEqual({
        results: [
          {
            clientId: offline.clientId,
            outcome: 'ADMITTED',
            isConflict: false,
            firstAdmission: null,
          },
        ],
      });
      expect(again.body).toEqual(first.body);

      const recorded = await prisma.scan.findFirstOrThrow({
        where: { clientId: offline.clientId },
      });

      expect(recorded).toMatchObject({ isOffline: true, deviceId: 'gate-phone-1', gateId: main });
      expect(recorded.scannedAt.toISOString()).toBe(offline.scannedAt);
    });

    it('flags a ticket two offline doors both let in, and one refunded meanwhile', async () => {
      const main = (await manifestOf()).event.gates[0]?.id ?? '';
      const { ticket, credential } = await ticketFor(festival, general.id);

      await scan(festival, { credential, gateId: main }, owner).expect(200);

      const late = await sync([offlineScan(ticket.id, main)]).expect(200);

      expect(late.body).toMatchObject({
        results: [
          {
            outcome: 'ALREADY_ADMITTED',
            isConflict: true,
            firstAdmission: { gateName: 'Main gate' },
          },
        ],
      });

      const refunded = await ticketFor(festival, general.id);

      await prisma.issuedTicket.update({
        where: { id: refunded.ticket.id },
        data: { status: 'VOID' },
      });

      expect((await sync([offlineScan(refunded.ticket.id, main)]).expect(200)).body).toMatchObject({
        results: [{ outcome: 'VOID', isConflict: true }],
      });

      const stats = (
        await get(`${orgPath()}/events/${festival.id}/checkin/stats`, door).expect(200)
      ).body as { conflicts: number };

      expect(stats.conflicts).toBeGreaterThanOrEqual(2);
    });

    it('keeps a device clock from writing the future, and refuses another event', async () => {
      const main = (await manifestOf()).event.gates[0]?.id ?? '';
      const { ticket } = await ticketFor(festival, general.id);
      const future = offlineScan(ticket.id, main, {
        scannedAt: new Date(Date.now() + 86_400_000).toISOString(),
      });

      await sync([future]).expect(200);

      const recorded = await prisma.scan.findFirstOrThrow({ where: { clientId: future.clientId } });

      expect(recorded.scannedAt.getTime()).toBeLessThanOrEqual(Date.now());

      const elsewhere = await ticketFor(
        other,
        (
          await prisma.ticketType.findFirstOrThrow({
            where: { eventId: other.id },
          })
        ).id,
      );

      expect((await sync([offlineScan(elsewhere.ticket.id, main)]).expect(200)).body).toMatchObject(
        {
          results: [{ outcome: 'NOT_VALID' }],
        },
      );
      await sync([]).expect(422);
    });
  });

  /**
   * Doc 06's entry window (decision 320, doc 18's Phase 7 item 4). It is the only thing that
   * turns a real, valid, unused ticket away, so each case is proved rather than assumed.
   */
  describe('entry windows', () => {
    const DAY_MS = 24 * 60 * 60 * 1000;
    const ago = (days: number) => new Date(Date.now() - days * DAY_MS).toISOString();
    const ahead = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString();

    const mainGate = async () => (await doorEvents()).items[0]?.gates[0]?.id ?? '';

    async function dayPass(name: string, validFrom: string | null, validUntil: string | null) {
      const category = await prisma.ticketCategory.findFirstOrThrow({
        where: { eventId: festival.id },
      });

      return addTicket(festival, category.id, name, { validFrom, validUntil });
    }

    it('turns a ticket away before its window opens, and says when it admits', async () => {
      const from = ahead(2);
      const until = ahead(3);
      const pass = await dayPass('Saturday Pass', from, until);
      const { credential, ticket } = await ticketFor(festival, pass.id);

      expect(
        (await scan(festival, { credential, gateId: await mainGate() }).expect(200)).body,
      ).toMatchObject({
        outcome: 'OUTSIDE_WINDOW',
        entryWindow: { from, until },
      });

      // Nobody went in, and the attempt is on the record like any other refusal.
      expect(
        await prisma.scan.findMany({ where: { ticketId: ticket.id }, select: { result: true } }),
      ).toEqual([{ result: 'OUTSIDE_WINDOW' }]);
    });

    it('turns a ticket away after its window closes', async () => {
      const pass = await dayPass('Yesterday Pass', ago(3), ago(2));
      const { credential } = await ticketFor(festival, pass.id);

      expect(
        (await scan(festival, { credential, gateId: await mainGate() }).expect(200)).body,
      ).toMatchObject({ outcome: 'OUTSIDE_WINDOW' });
    });

    it('lets a ticket in inside its window, and one with no window at any time', async () => {
      const pass = await dayPass('Today Pass', ago(1), ahead(1));
      const inside = await ticketFor(festival, pass.id);
      const gateId = await mainGate();

      expect(
        (await scan(festival, { credential: inside.credential, gateId }).expect(200)).body,
      ).toMatchObject({ outcome: 'ADMITTED' });

      const always = await ticketFor(festival, general.id);

      expect(
        (await scan(festival, { credential: always.credential, gateId }).expect(200)).body,
      ).toMatchObject({ outcome: 'ADMITTED' });
    });

    /**
     * The reason the window is judged on `scanned_at`. Someone walked in while their pass was
     * good, on a phone with no signal; the sync happens after the window shut, and they are
     * already inside. Judging it now would make the record say they were turned away.
     */
    it('judges a scan made offline by when the person arrived', async () => {
      const pass = await dayPass('Closed Since Pass', ago(3), ago(1));
      const { ticket } = await ticketFor(festival, pass.id);
      const gateId = await mainGate();
      const clientId = randomUUID();

      const synced = await send('post', `${orgPath()}/events/${festival.id}/checkin/sync`)
        .send({
          deviceId: 'gate-phone-window',
          scans: [
            {
              clientId,
              ticketId: ticket.id,
              gateId,
              method: 'QR',
              scannedAt: ago(2),
            },
          ],
        })
        .expect(200);

      expect((synced.body as { results: { outcome: string }[] }).results[0]?.outcome).toBe(
        'ADMITTED',
      );
    });

    it('puts every window on the manifest, so a phone with no signal agrees', async () => {
      const from = ahead(5);
      const pass = await dayPass('Manifest Pass', from, null);
      const manifest = manifestSchema.parse(
        (await get(`${orgPath()}/events/${festival.id}/checkin/manifest`, door).expect(200)).body,
      );

      expect(manifest.entryWindows).toContainEqual({
        ticketTypeId: pass.id,
        from,
        until: null,
      });

      // A delta carries them all too, or a phone could be left judging by an old one.
      const delta = manifestSchema.parse(
        (
          await get(
            `${orgPath()}/events/${festival.id}/checkin/manifest?since=${encodeURIComponent(manifest.cursor)}`,
            door,
          ).expect(200)
        ).body,
      );

      expect(delta.isFull).toBe(false);
      expect(delta.entryWindows).toEqual(manifest.entryWindows);
      // Only the tickets that have one, so this stays small on a phone.
      expect(
        delta.entryWindows.every(({ from: start, until }) => start !== null || until !== null),
      ).toBe(true);
    });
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
