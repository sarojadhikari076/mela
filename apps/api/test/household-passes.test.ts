import { randomUUID } from 'node:crypto';

import { problemSchema, scanResultSchema, syncResultSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  connectPayouts,
  createAccount,
  createOrganization,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { DoorDesk, type DoorEvent } from './support/door-desk.js';

/**
 * The admission rule, generalised (doc 22, P2c; decision 930): a ticket admits up to its `admits`
 * people, once an occurrence, and a scan records how many it let in. A ticket is 1 and behaves as
 * it always has; a household's pass is N, scanned once with "how many?", and late arrivals of a
 * household already in are added to its admission, online, up to N. `one_admission_per_ticket`
 * is unchanged, so two doors racing a pass get one admission, and a sync of two phones that both
 * let a pass in with no signal keeps one and flags the other.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let owner: Account;
let organizationId: string;
let event: DoorEvent;

const desk = new DoorDesk({
  app: () => app,
  owner: () => owner,
  organizationId: () => organizationId,
});
const codeOf = (body: unknown) => problemSchema.parse(body).code;

/** A ticket made a household's pass for `admits` people, as P2c's issuing does. */
async function passFor(admits: number) {
  const issued = await desk.ticket(event);

  await prisma.issuedTicket.update({ where: { id: issued.ticket.id }, data: { admits } });

  return issued;
}

const scanned = async (credential: string, people?: number) =>
  scanResultSchema.parse(
    (await desk.scan(event, { credential, clientId: randomUUID(), people }).expect(200)).body,
  );

const addPeople = (scanId: string, people: number) =>
  desk.send('post', `/events/${event.id}/checkin/scans/${scanId}/people`).send({ people });

beforeAll(async () => {
  app = await createHttpApp();
  prisma = app.get(PrismaService);
  owner = await createAccount(app);
  ({ id: organizationId } = await createOrganization(app, owner));
  await connectPayouts(app, organizationId);
  event = await desk.event('Shrestha wedding');
});

afterAll(async () => {
  await app.close();
});

describe('a ticket', () => {
  it('admits one person, once, as it always has', async () => {
    const { credential } = await desk.ticket(event);
    const before = await desk.stats(event);

    expect((await scanned(credential)).outcome).toBe('ADMITTED');
    expect((await scanned(credential)).outcome).toBe('ALREADY_ADMITTED');

    const after = await desk.stats(event);

    expect(after.admitted - before.admitted).toBe(1);
    expect(after.arrived - before.arrived).toBe(1);
  });

  it('refuses a scan for more than one person', async () => {
    const { credential } = await desk.ticket(event);
    const refused = await desk
      .scan(event, { credential, clientId: randomUUID(), people: 2 })
      .expect(422);

    expect(codeOf(refused.body)).toBe('PEOPLE_ABOVE_PASS');
  });
});

describe('a household’s pass', () => {
  it('admits as many as the door counts, up to N, in one scan', async () => {
    const { credential } = await passFor(5);
    const before = await desk.stats(event);
    const first = await scanned(credential, 3);

    expect(first.outcome).toBe('ADMITTED');
    expect(first.ticket?.admits).toBe(5);
    expect(first.admission).toMatchObject({ people: 3 });

    const after = await desk.stats(event);

    expect(after.admitted - before.admitted).toBe(1);
    expect(after.arrived - before.arrived).toBe(3);
  });

  it('is scanned once: a second scan is already in, and late arrivals are added up to N', async () => {
    const { credential } = await passFor(5);
    const first = await scanned(credential, 3);
    const again = await scanned(credential, 2);

    expect(again.outcome).toBe('ALREADY_ADMITTED');
    expect(again.firstAdmission).toMatchObject({ people: 3 });

    const scanId = first.admission?.scanId ?? '';

    expect((await addPeople(scanId, 2).expect(200)).body).toMatchObject({ people: 5 });
    expect(codeOf((await addPeople(scanId, 1).expect(409)).body)).toBe('PASS_FULL');
  });

  it('refuses more people than it admits', async () => {
    const { credential } = await passFor(4);

    expect(
      codeOf(
        (await desk.scan(event, { credential, clientId: randomUUID(), people: 5 }).expect(422))
          .body,
      ),
    ).toBe('PEOPLE_ABOVE_PASS');
  });

  it('admits once when two doors scan it at the same moment', async () => {
    const { credential, ticket } = await passFor(6);
    const before = await desk.stats(event);
    const results = await Promise.all([2, 4].map(async (people) => scanned(credential, people)));

    expect(results.map(({ outcome }) => outcome).toSorted()).toEqual([
      'ADMITTED',
      'ALREADY_ADMITTED',
    ]);

    const admitted = await prisma.scan.findMany({
      where: { ticketId: ticket.id, result: 'ADMITTED', voidedAt: null },
    });

    expect(admitted).toHaveLength(1);
    expect((await desk.stats(event)).arrived - before.arrived).toBe(admitted[0]?.people);
  });

  it('keeps one admission when two phones let it in with no signal, and flags the other', async () => {
    const { ticket } = await passFor(6);
    const before = await desk.stats(event);
    const offline = (people: number) => ({
      clientId: randomUUID(),
      ticketId: ticket.id,
      gateId: null,
      method: 'QR',
      scannedAt: new Date().toISOString(),
      people,
    });

    const first = syncResultSchema.parse(
      (await desk.sync(event, 'phone-a', [offline(2)]).expect(200)).body,
    );
    const second = syncResultSchema.parse(
      (await desk.sync(event, 'phone-b', [offline(4)]).expect(200)).body,
    );

    expect(first.results[0]?.outcome).toBe('ADMITTED');
    expect(second.results[0]?.outcome).toBe('ALREADY_ADMITTED');
    expect(second.results[0]?.isConflict).toBe(true);
    expect((await desk.stats(event)).arrived - before.arrived).toBe(2);
  });

  it('takes a scan of more than it admits, made with no signal, as all it admits', async () => {
    const { ticket } = await passFor(3);
    const synced = syncResultSchema.parse(
      (
        await desk
          .sync(event, 'phone-c', [
            {
              clientId: randomUUID(),
              ticketId: ticket.id,
              gateId: null,
              method: 'QR',
              scannedAt: new Date().toISOString(),
              people: 5,
            },
          ])
          .expect(200)
      ).body,
    );

    expect(synced.results[0]?.outcome).toBe('ADMITTED');

    const admitted = await prisma.scan.findFirstOrThrow({
      where: { ticketId: ticket.id, result: 'ADMITTED' },
    });

    expect(admitted.people).toBe(3);
  });

  it('can be undone, and scanned again', async () => {
    const { credential, ticket } = await passFor(4);

    await scanned(credential, 4);
    await desk.send('post', `/events/${event.id}/checkin/tickets/${ticket.id}/undo`).expect(204);

    expect((await scanned(credential, 2)).outcome).toBe('ADMITTED');
  });
});

describe('the database', () => {
  it('holds a scan’s people within its ticket’s, and both above none', async () => {
    const { ticket } = await passFor(3);
    const occurrence = await prisma.occurrence.findFirstOrThrow({ where: { eventId: event.id } });
    const row = (people: number) => ({
      organizationId,
      eventId: event.id,
      ticketId: ticket.id,
      occurrenceId: occurrence.id,
      result: 'ADMITTED',
      method: 'QR',
      actorName: 'Test',
      scannedAt: new Date(),
      people,
    });

    await expect(prisma.scan.create({ data: row(4) })).rejects.toThrow();
    await expect(prisma.scan.create({ data: row(0) })).rejects.toThrow();
    await expect(
      prisma.issuedTicket.update({ where: { id: ticket.id }, data: { admits: 0 } }),
    ).rejects.toThrow();

    const admitted = await prisma.scan.create({ data: row(3) });

    await expect(
      prisma.scan.update({ where: { id: admitted.id }, data: { people: 4 } }),
    ).rejects.toThrow();
  });

  it('keeps a ticket admitting one unless something makes it a pass', async () => {
    const { ticket } = await desk.ticket(event);

    expect(ticket.admits).toBe(1);
  });
});
