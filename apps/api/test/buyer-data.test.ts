import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { buyerDataExportSchema } from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import type { EmailSender } from '#core/email/email-sender.js';
import type { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { Clock } from '#core/time/clock.js';

import { OrdersRepository } from '../src/modules/orders/index.js';
import { BuyerDataEmailHandler } from '../src/modules/privacy/application/buyer-data-email.handler.js';
import { BUYER_DATA_REQUESTED_TOPIC } from '../src/modules/privacy/domain/privacy-topics.js';
import { BuyerDataRepository } from '../src/modules/privacy/infrastructure/buyer-data.repository.js';
import { TicketLookupEmailHandler } from '../src/modules/ticketing/application/ticket-lookup-email.handler.js';
import { TicketLookupsRepository } from '../src/modules/ticketing/infrastructure/ticket-lookups.repository.js';

import { connectPayouts, createAccount, createOrganization } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { EMAIL_SITE } from './support/email-site.js';

/** Only the parts of a queued email these tests read. */
type SentEmail = { to: string; subject: string };

describe('a buyer asks for their own data', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let handler: BuyerDataEmailHandler;
  let ticketHandler: TicketLookupEmailHandler;
  let eventId: string;
  let organizationId: string;
  const send = vi.fn<(email: SentEmail) => Promise<void>>();

  const http = () => request(app.getHttpServer());
  const ask = (email: string) => http().post('/v1/buyer-data').send({ email });
  const exportFor = (email: string, code: string) =>
    http().post('/v1/buyer-data/export').send({ email, code });
  const codeSentTo = (to: string) =>
    send.mock.calls.findLast(([email]) => email.to === to)?.[0].subject.slice(0, 6) ?? '';

  const address = () => `mydata-${randomUUID().slice(0, 8)}@example.com`;

  /**
   * Built with separate top-level writes rather than nested ones, because `organization_id` on an
   * answer and a ticket is managed by their composite relations (doc 20).
   */
  async function addOrder(email: string) {
    const order = await prisma.order.create({
      data: {
        organizationId,
        eventId,
        checkoutId: randomUUID(),
        code: `TP-${randomUUID().slice(0, 6).toUpperCase()}`,
        status: 'PAID',
        firstName: 'Ada',
        lastName: 'Byron',
        email,
        phone: '07700 900123',
        subtotalMinor: 2500,
        discountMinor: 0,
        buyerFeeMinor: 0,
        vatMinor: 0,
        totalMinor: 2500,
        platformFeeMinor: 0,
        currency: 'GBP',
        feeMode: 'PASS_ON',
        vatRateBp: 0,
        pricingVersion: 1,
        paidAt: new Date(),
      },
    });

    const item = await prisma.orderItem.create({
      data: {
        orderId: order.id,
        ticketTypeId: randomUUID(),
        nameSnapshot: 'Weekend Pass',
        itemType: 'ADMISSION',
        unitPriceMinor: 2500,
        quantity: 1,
        discountMinor: 0,
        buyerFeeMinor: 0,
        vatRateBp: 0,
        attendees: [{ 'Full name': 'Ada Byron' }],
      },
    });

    await prisma.orderAnswer.create({
      data: {
        organizationId,
        eventId,
        orderId: order.id,
        orderItemId: item.id,
        question: 'Any access requirements?',
        answer: 'Step-free access please',
        isSensitive: true,
      },
    });

    await prisma.issuedTicket.create({
      data: {
        organizationId,
        eventId,
        orderId: order.id,
        orderItemId: item.id,
        position: 0,
        name: 'Weekend Pass',
        manualCode: randomUUID().slice(0, 8).toUpperCase(),
        keyId: 'test',
        attendeeName: 'Ada Byron',
        attendeeEmail: email,
      },
    });

    return order;
  }

  async function addReport(email: string) {
    const issue = await prisma.issue.create({
      data: {
        organizationId,
        eventId,
        reference: `LF-${randomUUID().slice(0, 6).toUpperCase()}`,
        kind: 'LOST_ITEM',
        source: 'PUBLIC',
        summary: 'Lost a blue coat',
        details: 'Left it near the bar',
        reporterName: 'Ada Byron',
        reporterEmail: email,
        reporterPhone: '07700 900123',
      },
    });

    await prisma.issueMessage.createMany({
      data: [
        {
          organizationId,
          eventId,
          issueId: issue.id,
          authorType: 'REPORTER',
          authorName: 'Ada Byron',
          body: 'It has a train ticket in the pocket',
        },
        {
          organizationId,
          eventId,
          issueId: issue.id,
          authorType: 'STAFF',
          authorName: 'Morgan Manager',
          body: 'Probably the one in the office, do not promise yet',
          isInternal: true,
        },
      ],
    });

    return issue;
  }

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);

    const registry = { on: () => undefined } as unknown as DomainEventRegistry;
    const sender = { send, site: EMAIL_SITE } as unknown as EmailSender;

    handler = new BuyerDataEmailHandler(
      registry,
      app.get(TicketLookupsRepository, { strict: false }),
      app.get(BuyerDataRepository, { strict: false }),
      sender,
      app.get(EnvService, { strict: false }),
      app.get(Clock, { strict: false }),
    );
    ticketHandler = new TicketLookupEmailHandler(
      registry,
      app.get(TicketLookupsRepository, { strict: false }),
      app.get(OrdersRepository, { strict: false }),
      sender,
      app.get(EnvService, { strict: false }),
      app.get(Clock, { strict: false }),
    );

    const owner = await createAccount(app);

    ({ id: organizationId } = await createOrganization(app, owner));
    await connectPayouts(app, organizationId);

    const created = await http()
      .post(`/v1/organizations/${organizationId}/events`)
      .set('Cookie', owner.cookie)
      .set('Origin', 'http://localhost:3001')
      .send({
        name: 'Subject Access Festival',
        description: '',
        venueName: 'Riverside Park',
        venueAddress: '1 River Road',
        city: 'Bristol',
        timezone: 'Europe/London',
        refundPolicy: 'UP_TO_7_DAYS',
        startsAt: '2030-07-02T15:00:00.000Z',
        endsAt: '2030-07-04T22:00:00.000Z',
      })
      .expect(201);

    eventId = (created.body as { id: string }).id;
  });

  beforeEach(() => {
    send.mockReset();
    send.mockResolvedValue();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers the same for any address, and keeps no code in the outbox', async () => {
    const email = address();

    await addOrder(email);

    const known = await ask(email).expect(202);
    const unknown = await ask(address()).expect(202);

    expect(known.body).toEqual(unknown.body);
    expect(send).not.toHaveBeenCalled();

    const event = await prisma.outboxEvent.findFirstOrThrow({
      where: { topic: BUYER_DATA_REQUESTED_TOPIC },
      orderBy: { id: 'desc' },
    });

    // The address and what it asked for, and no code: the code is made in the handler.
    expect(Object.keys(event.payload as object).sort()).toEqual(['email', 'purpose']);
  });

  it('emails a code to someone we hold data about, and nothing to anyone else', async () => {
    const email = address();

    await addOrder(email);
    await handler.handle({ email });
    await handler.handle({ email: address() });

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0].to).toBe(email);
  });

  /** Someone who only ever reported a lost coat is still a person with a right of access. */
  it('emails a code to someone who has only ever filed a report', async () => {
    const email = address();

    await addReport(email);
    await handler.handle({ email });

    expect(send).toHaveBeenCalledTimes(1);
  });

  /**
   * The reason the purpose is in the hash. A code emailed to find someone's tickets must not open
   * their whole record, and the code for their record must not stand in for the other.
   */
  it('refuses a code emailed for finding tickets, and the other way round', async () => {
    const email = address();

    await addOrder(email);
    await ticketHandler.handle({ email });

    const ticketCode = codeSentTo(email);

    await exportFor(email, ticketCode).expect(422);

    send.mockReset();
    send.mockResolvedValue();
    await handler.handle({ email });

    const dataCode = codeSentTo(email);

    await http().post('/v1/ticket-lookups/verify').send({ email, code: dataCode }).expect(422);
    await exportFor(email, dataCode).expect(200);
  });

  it('gives that address everything held about it, and nobody else anything', async () => {
    const email = address();
    const order = await addOrder(email);
    const report = await addReport(email);
    const stranger = address();
    const otherOrder = await addOrder(stranger);

    await handler.handle({ email });

    const body = buyerDataExportSchema.parse(
      (await exportFor(email, codeSentTo(email)).expect(200)).body,
    );

    expect(body.email).toBe(email);
    expect(body.orders).toHaveLength(1);
    expect(body.orders[0]).toMatchObject({
      code: order.code,
      eventName: 'Subject Access Festival',
      firstName: 'Ada',
      phone: '07700 900123',
      totalMinor: 2500,
    });
    expect(body.orders[0]?.items[0]).toMatchObject({ name: 'Weekend Pass', quantity: 1 });
    expect(body.orders[0]?.items[0]?.attendees).toEqual([{ 'Full name': 'Ada Byron' }]);
    expect(body.orders[0]?.tickets[0]).toMatchObject({ attendeeEmail: email, status: 'VALID' });

    // Their own sensitive answer is theirs to have, unlike an organiser's export (doc 09).
    expect(body.orders[0]?.answers).toEqual([
      {
        question: 'Any access requirements?',
        answer: 'Step-free access please',
        isSensitive: true,
      },
    ]);

    expect(body.reports).toHaveLength(1);
    expect(body.reports[0]).toMatchObject({
      reference: report.reference,
      summary: 'Lost a blue coat',
      reporterPhone: '07700 900123',
    });

    // What the reporter was shown, and not the note the team kept to itself.
    expect(body.reports[0]?.messages.map(({ body: text }) => text)).toEqual([
      'It has a train ticket in the pocket',
    ]);

    const everything = JSON.stringify(body);

    expect(everything).not.toContain(stranger);
    expect(everything).not.toContain(otherOrder.code);
    expect(everything).not.toContain('do not promise yet');
  });

  it('works once', async () => {
    const email = address();

    await addOrder(email);
    await handler.handle({ email });

    const code = codeSentTo(email);

    await exportFor(email, code).expect(200);
    await exportFor(email, code).expect(422);
  });

  it('stores neither the address nor the code', async () => {
    const email = address();

    await addOrder(email);
    await handler.handle({ email });

    const rows = await prisma.ticketLookup.findMany();

    expect(JSON.stringify(rows)).not.toContain(email);
    expect(JSON.stringify(rows)).not.toContain(codeSentTo(email));
  });
});
