import { randomUUID } from 'node:crypto';

import { buyerDataExportSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import type { BuyerDataCodeHandler } from '../src/modules/privacy/application/buyer-data-code.handler.js';
import { BUYER_DATA_REQUESTED_TOPIC } from '../src/modules/privacy/domain/privacy-topics.js';
import type { TicketLookupCodeHandler } from '../src/modules/ticketing/application/ticket-lookup-code.handler.js';

import { connectPayouts, createAccount, createOrganization } from './support/accounts.js';
import { addBuyerOrder, addBuyerReport } from './support/buyer-records.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { lookupCodeHandlers } from './support/handlers.js';
import { eventPayload } from './support/payloads.js';

/** A reference the table's check accepts: `CMP-` then six of A to Z and 2 to 9, never 0 or 1. */
const complaintReference = () =>
  `CMP-${randomUUID()
    .replaceAll(/[^A-HJ-NP-Z2-9]/gi, '')
    .slice(0, 6)
    .toUpperCase()
    .padEnd(6, 'X')}`;

describe('a buyer asks for their own data', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let handler: BuyerDataCodeHandler;
  let ticketHandler: TicketLookupCodeHandler;
  let eventId: string;
  let organizationId: string;
  const emails = fakeEmails();
  const { send } = emails;

  const http = () => request(app.getHttpServer());
  const ask = (email: string) => http().post('/v1/buyer-data').send({ email });
  const exportFor = (email: string, code: string) =>
    http().post('/v1/buyer-data/export').send({ email, code });
  const codeSentTo = (to: string) =>
    send.mock.calls.findLast(([email]) => email.to === to)?.[0].subject.slice(0, 6) ?? '';

  const address = () => `mydata-${randomUUID().slice(0, 8)}@example.com`;

  const addOrder = (email: string) => addBuyerOrder(prisma, { organizationId, eventId }, email);
  const addReport = (email: string) => addBuyerReport(prisma, { organizationId, eventId }, email);

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);

    ({ buyerData: handler, tickets: ticketHandler } = lookupCodeHandlers(app, emails.sender));

    const owner = await createAccount(app);

    ({ id: organizationId } = await createOrganization(app, owner));
    await connectPayouts(app, organizationId);

    const created = await http()
      .post(`/v1/organizations/${organizationId}/events`)
      .set('Cookie', owner.cookie)
      .set('Origin', 'http://localhost:3001')
      .send(
        eventPayload({
          name: 'Subject Access Festival',
          description: '',
          refundPolicy: 'UP_TO_7_DAYS',
        }),
      )
      .expect(201);

    eventId = (created.body as { id: string }).id;
  });

  beforeEach(() => {
    emails.reset();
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

    // The address, what it asked for and the page's language, and no code: the handler makes it.
    expect(Object.keys(event.payload as object).sort()).toEqual(['email', 'language', 'purpose']);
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

  /** Decision 805 put complaints in the export, so someone who only ever complained gets a code. */
  it('emails a code to someone who has only ever complained to Mela', async () => {
    const email = address();
    const createdAt = new Date();

    await prisma.complaint.create({
      data: {
        reference: complaintReference(),
        name: 'Ada Byron',
        email,
        category: 'REFUND',
        message: 'I was charged twice.',
        createdAt,
        dueAt: new Date(createdAt.getTime() + 15 * 86_400_000),
      },
    });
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

    emails.reset();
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

  // Decision 805: a complaint to Mela is the person's too.
  it('includes the complaints the address made to Mela, with Mela’s replies', async () => {
    const email = address();

    await addOrder(email);

    const createdAt = new Date();
    const complaint = await prisma.complaint.create({
      data: {
        reference: complaintReference(),
        name: 'Ada Byron',
        email,
        category: 'REFUND',
        message: 'I was charged twice.',
        createdAt,
        dueAt: new Date(createdAt.getTime() + 15 * 86_400_000),
      },
    });

    await prisma.complaintReply.create({
      data: {
        complaintId: complaint.id,
        authorId: randomUUID(),
        authorName: 'Sam Support',
        body: 'The second charge has gone back.',
      },
    });
    await handler.handle({ email });

    const body = buyerDataExportSchema.parse(
      (await exportFor(email, codeSentTo(email)).expect(200)).body,
    );

    expect(body.complaints).toEqual([
      expect.objectContaining({
        reference: complaint.reference,
        message: 'I was charged twice.',
        replies: [expect.objectContaining({ body: 'The second charge has gone back.' })],
      }),
    ]);
  });

  // Decision 806: a staff member who sets an order's email to their own reaches nothing by it.
  it('follows the address the order was placed with, not one staff changed it to', async () => {
    const buyer = address();
    const staff = address();
    const order = await addOrder(buyer);

    await addOrder(staff);
    await prisma.order.update({ where: { id: order.id }, data: { email: staff } });

    await handler.handle({ email: staff });

    const theirs = buyerDataExportSchema.parse(
      (await exportFor(staff, codeSentTo(staff)).expect(200)).body,
    );

    expect(theirs.orders.map(({ code }) => code)).not.toContain(order.code);

    await handler.handle({ email: buyer });

    const mine = buyerDataExportSchema.parse(
      (await exportFor(buyer, codeSentTo(buyer)).expect(200)).body,
    );

    expect(mine.orders.map(({ code }) => code)).toEqual([order.code]);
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
