import { eventSchema, problemSchema, ticketTypeSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { eventPayload, ticketTypePayload, type TicketTypePayload } from './support/payloads.js';

/** PostgreSQL's code for a row that breaks a foreign key. */
const FOREIGN_KEY_VIOLATION = '23503';

/**
 * Decision 430: an event sells in one currency, and the database holds every money-carrying row to
 * it. These go round the API on purpose, because the API refusing is not the guarantee: the
 * composite keys are, so a sum over one event's money can never add two currencies.
 */
let app: INestApplication<App>;
let owner: Account;
let organizationId: string;

const send = (path: string) =>
  request(app.getHttpServer())
    .post(`/v1/organizations/${organizationId}/events${path}`)
    .set('Cookie', owner.cookie)
    .set('Origin', DASHBOARD_ORIGIN);

const prisma = () => app.get(PrismaService);

async function createEvent() {
  const response = await send('').send(eventPayload()).expect(201);

  return eventSchema.parse(response.body);
}

async function createTicket(eventId: string) {
  const ticket = await priceTicket(eventId, {}, 201);

  return (ticket.body as { id: string }).id;
}

/** A ticket offered on the event, priced as `change` says, answered with `status`. */
async function priceTicket(eventId: string, change: Partial<TicketTypePayload>, status: number) {
  const category = await send(`/${eventId}/ticket-categories`)
    .send({ name: 'General admission', description: '' })
    .expect(201);

  return send(`/${eventId}/ticket-types`)
    .send(ticketTypePayload((category.body as { id: string }).id, change))
    .expect(status);
}

/** An event selling in `currency`, set while nothing is priced, as decision 430 allows. */
async function eventIn(currency: string) {
  const event = await createEvent();

  await prisma().event.update({ where: { id: event.id }, data: { currency } });

  return event.id;
}

/** The SQLSTATE PostgreSQL answered with, or null when the statement succeeded. */
async function sqlState(run: () => Promise<unknown>): Promise<string | null> {
  try {
    await run();

    return null;
  } catch (error) {
    const cause = (error as { cause?: { originalCode?: string } }).cause;
    const meta = (
      error as { meta?: { driverAdapterError?: { cause?: { originalCode?: string } } } }
    ).meta;

    return cause?.originalCode ?? meta?.driverAdapterError?.cause?.originalCode ?? 'unknown';
  }
}

beforeAll(async () => {
  app = await createHttpApp();
  owner = await createAccount(app);
  organizationId = (await createOrganization(app, owner)).id;
});

afterAll(async () => {
  await app.close();
});

describe('an event sells in one currency', () => {
  it('answers with the currency a new event sells in', async () => {
    const event = await createEvent();

    expect(event.currency).toBe('GBP');
  });

  it('refuses a ticket priced in another currency than its event', async () => {
    const event = await createEvent();
    const ticketId = await createTicket(event.id);

    const state = await sqlState(
      () =>
        prisma().$executeRaw`UPDATE ticket_type SET currency = 'AUD' WHERE id = ${ticketId}::uuid`,
    );

    expect(state).toBe(FOREIGN_KEY_VIOLATION);
  });

  it("won't change an event's currency once a price refers to it", async () => {
    const event = await createEvent();
    await createTicket(event.id);

    const state = await sqlState(
      () => prisma().$executeRaw`UPDATE event SET currency = 'AUD' WHERE id = ${event.id}::uuid`,
    );

    expect(state).toBe(FOREIGN_KEY_VIOLATION);
  });

  it('lets an event with nothing priced yet change its currency', async () => {
    const event = await createEvent();

    const state = await sqlState(
      () => prisma().$executeRaw`UPDATE event SET currency = 'AUD' WHERE id = ${event.id}::uuid`,
    );

    expect(state).toBeNull();
  });

  it('refuses a code that is not three capital letters', async () => {
    const event = await createEvent();

    const state = await sqlState(
      () => prisma().$executeRaw`UPDATE event SET currency = 'gb1' WHERE id = ${event.id}::uuid`,
    );

    expect(state).toBe('23514');
  });
});

describe('an event priced in each currency (decision 432)', () => {
  it('charges each currency its own fee', async () => {
    const dollars = await eventIn('AUD');
    const rupees = await eventIn('NPR');

    const inDollars = ticketTypeSchema.parse(
      (await priceTicket(dollars, { priceMinor: 4500, currency: 'AUD' }, 201)).body,
    );
    const inRupees = ticketTypeSchema.parse(
      (await priceTicket(rupees, { priceMinor: 120_000, currency: 'NPR' }, 201)).body,
    );

    // 1.5% + A$0.65 on A$45, and 5% with no fixed part on NPR 1,200.
    expect(inDollars.buyerPays).toEqual({ amountMinor: 4633, currency: 'AUD' });
    expect(inRupees.buyerPays).toEqual({ amountMinor: 126_000, currency: 'NPR' });
  });

  it('takes a rupee price that the pound limit would refuse', async () => {
    const rupees = await eventIn('NPR');

    await priceTicket(rupees, { priceMinor: 1_500_000, currency: 'NPR' }, 201);
    await priceTicket((await createEvent()).id, { priceMinor: 1_500_000 }, 422);
  });

  it('refuses a price in another currency than the event sells in', async () => {
    const rupees = await eventIn('NPR');
    const response = await priceTicket(rupees, { currency: 'GBP' }, 422);

    expect(problemSchema.parse(response.body).code).toBe('CURRENCY_MISMATCH');
  });
});
