import type { AddressInfo, Server } from 'node:net';

import type { INestApplication } from '@nestjs/common';
import type { LiveSignal } from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '../src/core/database/prisma.service.js';
import { LivePublisher } from '../src/core/live/live.publisher.js';

import {
  addMember,
  assignToEvent,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

type Frame = { event: string; data: string };

/** Reads a stream's frames as they come, so a test can wait for one or prove one never came. */
class LiveClient {
  readonly frames: Frame[] = [];
  private readonly controller = new AbortController();
  private waiters: (() => void)[] = [];

  private constructor(readonly response: Response) {}

  static async open(url: string, cookie: string[]): Promise<LiveClient> {
    const controller = new AbortController();
    const response = await fetch(url, {
      headers: { cookie: cookie.map((value) => value.split(';')[0]).join('; ') },
      signal: controller.signal,
    });
    const client = new LiveClient(response);

    client.controller.signal.addEventListener('abort', () => {
      controller.abort();
    });

    if (response.ok && response.body) {
      void client.read(response.body);
    }

    return client;
  }

  private async read(body: ReadableStream<Uint8Array>): Promise<void> {
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      for await (const chunk of body) {
        buffer += decoder.decode(chunk, { stream: true });

        let end = buffer.indexOf('\n\n');

        while (end !== -1) {
          const block = buffer.slice(0, end);

          buffer = buffer.slice(end + 2);
          end = buffer.indexOf('\n\n');

          const lines = block.split('\n');
          const event = lines.find((line) => line.startsWith('event: '))?.slice(7);
          const data = lines.find((line) => line.startsWith('data: '))?.slice(6) ?? '';

          if (event) {
            this.frames.push({ event, data });
            this.waiters.forEach((wake) => {
              wake();
            });
          }
        }
      }
    } catch {
      // Aborted by the test.
    }
  }

  signals(): LiveSignal[] {
    return this.frames
      .filter(({ event }) => event === 'signal')
      .flatMap(({ data }) => JSON.parse(data) as LiveSignal[]);
  }

  async waitFor(match: (frames: Frame[]) => boolean, timeoutMs = 5_000): Promise<void> {
    const deadline = Date.now() + timeoutMs;

    while (!match(this.frames)) {
      if (Date.now() > deadline) {
        throw new Error(`Timed out. Frames: ${JSON.stringify(this.frames)}`);
      }

      await new Promise<void>((resolve) => {
        this.waiters.push(resolve);
        setTimeout(resolve, 100);
      });
      this.waiters = [];
    }
  }

  close(): void {
    this.controller.abort();
  }
}

describe('live updates', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let publisher: LivePublisher;
  let baseUrl: string;
  let owner: Account;
  let finance: Account;
  let door: Account;
  let outsider: Account;
  let organizationId: string;
  let otherOrganizationId: string;
  let doorEventId: string;
  let otherEventId: string;
  const clients: LiveClient[] = [];

  const livePath = (orgId = organizationId) => `/v1/organizations/${orgId}/live`;
  const open = async (account: Account, orgId = organizationId) => {
    const client = await LiveClient.open(`${baseUrl}${livePath(orgId)}`, account.cookie);

    clients.push(client);
    await client.waitFor((frames) => frames.some(({ event }) => event === 'ready'));

    return client;
  };

  beforeAll(async () => {
    app = await createHttpApp();
    await app.listen(0);
    baseUrl = `http://127.0.0.1:${String(((app.getHttpServer() as unknown as Server).address() as AddressInfo).port)}`;
    prisma = app.get(PrismaService);
    publisher = app.get(LivePublisher);
    owner = await createAccount(app);
    finance = await createAccount(app);
    door = await createAccount(app);
    outsider = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    ({ id: otherOrganizationId } = await createOrganization(app, outsider));
    await addMember(app, organizationId, finance, 'finance');
    await addMember(app, organizationId, door, 'door_staff');

    const ids: string[] = [];

    for (const name of ['Door Night', 'Other Night']) {
      const event = await request(app.getHttpServer())
        .post(`/v1/organizations/${organizationId}/events`)
        .set('Cookie', owner.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .send({
          name,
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

      ids.push((event.body as { id: string }).id);
    }

    [doorEventId = '', otherEventId = ''] = ids;

    await assignToEvent(app, organizationId, doorEventId, door);
  });

  afterAll(async () => {
    clients.forEach((client) => {
      client.close();
    });
    await app.close();
  });

  it('answers like a missing organisation to anyone outside it', async () => {
    await request(app.getHttpServer()).get(livePath()).expect(401);
    await request(app.getHttpServer()).get(livePath()).set('Cookie', outsider.cookie).expect(404);
  });

  it('opens with ready, and the reconnect delay, before anything has changed', async () => {
    const client = await open(owner);

    expect(client.response.headers.get('content-type')).toContain('text/event-stream');
    expect(client.response.headers.get('cache-control')).toContain('no-cache');
    expect(client.frames[0]).toMatchObject({ event: 'ready' });
  });

  it('gathers repeated signals into one message', async () => {
    const client = await open(owner);

    for (let index = 0; index < 50; index += 1) {
      publisher.publish(organizationId, { topic: 'inventory', eventId: doorEventId });
    }

    publisher.publish(organizationId, { topic: 'orders', eventId: doorEventId });

    await client.waitFor((frames) => frames.some(({ event }) => event === 'signal'));
    // One more batch window, to prove nothing else follows.
    await new Promise((resolve) => setTimeout(resolve, 1_300));

    expect(client.frames.filter(({ event }) => event === 'signal')).toHaveLength(1);
    expect(client.signals()).toEqual(
      expect.arrayContaining([
        { topic: 'inventory', eventId: doorEventId },
        { topic: 'orders', eventId: doorEventId },
      ]),
    );
  });

  it('only tells each role what it may read, and door staff only about their events', async () => {
    const ownerClient = await open(owner);
    const financeClient = await open(finance);
    const doorClient = await open(door);
    const outsiderClient = await open(outsider, otherOrganizationId);

    publisher.publish(
      organizationId,
      { topic: 'orders', eventId: doorEventId },
      { topic: 'checkin', eventId: doorEventId },
      { topic: 'checkin', eventId: otherEventId },
      { topic: 'events', eventId: null },
    );

    await ownerClient.waitFor(() => ownerClient.signals().length === 4);
    await financeClient.waitFor(() => financeClient.signals().length > 0);
    await doorClient.waitFor(() => doorClient.signals().length > 0);
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(financeClient.signals()).toEqual(
      expect.arrayContaining([
        { topic: 'orders', eventId: doorEventId },
        { topic: 'events', eventId: null },
      ]),
    );
    expect(financeClient.signals().some(({ topic }) => topic === 'checkin')).toBe(false);
    expect(doorClient.signals()).toEqual([{ topic: 'checkin', eventId: doorEventId }]);
    expect(outsiderClient.signals()).toEqual([]);
  });

  it('tells the organisation once a change has committed', async () => {
    const client = await open(owner);
    const { version } = await prisma.event.findUniqueOrThrow({ where: { id: otherEventId } });

    await request(app.getHttpServer())
      .post(`/v1/organizations/${organizationId}/events/${otherEventId}/archive`)
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('If-Match', String(version))
      .expect(200);

    await client.waitFor(() =>
      client.signals().some(({ topic, eventId }) => topic === 'events' && eventId === otherEventId),
    );
  });
});
