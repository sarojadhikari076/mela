import { eventSchema } from '@mela/contracts';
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
import { eventPayload, ticketTypePayload } from './support/payloads.js';

/** PostgreSQL's code for a row that breaks a foreign key. */
const FOREIGN_KEY_VIOLATION = '23503';

/**
 * Decision 430: an event sells in one currency, and the database holds every money-carrying row to
 * it. These go round the API on purpose, because the API refusing is not the guarantee: the
 * composite keys are, so a sum over one event's money can never add two currencies.
 */
describe('an event sells in one currency', () => {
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
    const category = await send(`/${eventId}/ticket-categories`)
      .send({ name: 'General admission', description: '' })
      .expect(201);
    const ticket = await send(`/${eventId}/ticket-types`)
      .send(ticketTypePayload((category.body as { id: string }).id))
      .expect(201);

    return (ticket.body as { id: string }).id;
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
