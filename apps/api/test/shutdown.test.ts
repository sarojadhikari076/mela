import { once } from 'node:events';
import { Agent, get, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { getQueueToken } from '@nestjs/bullmq';
import type { BeforeApplicationShutdown, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { HealthService } from '#core/health/health.service.js';
import { HEARTBEAT_QUEUE } from '#core/heartbeat/heartbeat.constants.js';
import { HeartbeatProcessor } from '#core/heartbeat/heartbeat.processor.js';
import { LiveHub } from '#core/live/live-hub.js';
import { RedisService } from '#core/redis/redis.service.js';

import { HttpAppModule } from '../src/http-app.module.js';
import { WorkerAppModule } from '../src/worker-app.module.js';

import { createAccount, createOrganization } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

/**
 * `node --watch` and a deploy both stop the API with SIGTERM, and the old process has to exit
 * before its replacement can listen. Nest's last step is `server.close()`, which waits for every
 * connection to end, and Node goes on answering requests on a kept-alive connection until it does.
 * The dashboard's `/v1` proxy keeps its connections alive, and an EventSource reconnects seconds
 * after its stream ends, so a stream ended on shutdown used to come straight back on the same
 * connection and hold the old process up for good (doc 20, decision 460).
 *
 * Each test plays that proxy: one connection, kept alive, with a live stream on it.
 */
describe('stopping the API with a live stream open', () => {
  let app: INestApplication<App> | undefined;
  let proxy: Agent | undefined;
  /** A test that holds the shutdown part way lets it go here too, should it fail while holding. */
  let letShutdownGo = () => {};
  let closing: Promise<void> | undefined;

  afterEach(async () => {
    letShutdownGo();
    // Lets the server close even when a test failed with the connection still open.
    proxy?.destroy();
    await (closing ?? app?.close());
    app = undefined;
    closing = undefined;
  });

  async function start() {
    app = await createHttpApp();
    await app.listen(0);

    const server = app.getHttpServer() as unknown as Server;
    const { port } = server.address() as AddressInfo;
    const owner = await createAccount(app);
    const { id: organizationId } = await createOrganization(app, owner);
    const cookie = owner.cookie.map((value) => value.split(';')[0]).join('; ');
    const agent = new Agent({ keepAlive: true, maxSockets: 1 });

    proxy = agent;

    const send = async (path: string) => {
      const answer = await new Promise<IncomingMessage>((resolve, reject) => {
        get({ host: '127.0.0.1', port, path, agent, headers: { cookie } }, resolve).on(
          'error',
          reject,
        );
      });

      return { answer, connection: answer.socket.localPort };
    };

    const livePath = `/v1/organizations/${organizationId}/live`;
    const openStream = async () => {
      const { answer, connection } = await send(livePath);

      expect(answer.statusCode).toBe(200);

      await new Promise<void>((resolve) => {
        let text = '';
        const read = (chunk: Buffer) => {
          text += chunk.toString();

          if (text.includes('event: ready')) {
            answer.off('data', read);
            resolve();
          }
        };

        answer.on('data', read);
      });

      return { connection, socket: answer.socket, ended: once(answer, 'end') };
    };

    return { app, server, send, openStream, livePath };
  }

  it('ends open streams and refuses new ones, so the server can close', async () => {
    const { app, send, openStream, livePath } = await start();
    const stream = await openStream();

    // Holds the shutdown after every module has been told to stop, before the server closes.
    const held = Promise.withResolvers<undefined>();

    letShutdownGo = () => {
      held.resolve(undefined);
    };
    Object.assign(app.get(HttpAppModule), {
      beforeApplicationShutdown: () => held.promise,
    } satisfies BeforeApplicationShutdown);

    closing = app.close();
    await stream.ended;

    // What the browser does next, on the connection the proxy kept.
    const { answer, connection } = await send(livePath);

    answer.resume();
    expect(connection).toBe(stream.connection);
    expect(answer.statusCode).toBe(503);

    letShutdownGo();
    await within(closing, 'the server to close');
  });

  it('closes a connection the moment its stream ends, once the server has stopped listening', async () => {
    const { app, server, openStream } = await start();
    const stream = await openStream();
    // Busy with the stream, so closing the server leaves the connection open, as in the hang.
    const closed = new Promise((resolve) => server.close(resolve));
    const dropped = once(stream.socket, 'close');

    app.get(LiveHub).onModuleDestroy();
    await stream.ended;

    // Straight away, not after Node's 5-second keep-alive timeout, which each request resets.
    await within(dropped, 'the connection to close', 1_000);
    await within(closed, 'the server to close', 1_000);
  });
});

/**
 * Both processes let running work finish when they stop: the API its requests, the worker its
 * jobs. Nest tells every module to stop (`onModuleDestroy`) before it closes the server, and the
 * database and Redis used to close there, so that work finished without them (decision 461).
 */
describe('stopping with work in flight', () => {
  /** A test holds its request or job part way, and lets it go here too should it fail meanwhile. */
  let letWorkGo = () => {};

  afterEach(() => {
    letWorkGo();
    vi.restoreAllMocks();
  });

  function hold() {
    const started = Promise.withResolvers<undefined>();
    const held = Promise.withResolvers<undefined>();

    letWorkGo = () => {
      held.resolve(undefined);
    };

    return {
      started: started.promise,
      wait: async () => {
        started.resolve(undefined);
        await held.promise;
      },
    };
  }

  it('the API keeps the database and Redis until its last request is answered', async () => {
    const app = await createHttpApp();

    await app.listen(0);

    const server = app.getHttpServer() as unknown as Server;
    const health = app.get(HealthService);
    const readiness = health.readiness.bind(health);
    const call = hold();

    vi.spyOn(health, 'readiness').mockImplementation(async () => {
      await call.wait();
      return readiness();
    });

    // Under way when the API is told to stop. The check reads the database.
    const answer = request(server)
      .get('/health/ready')
      .then((response) => response);

    await call.started;

    const closing = app.close();

    // Every module has been told to stop, and the server waits for this request.
    await vi.waitFor(() => {
      expect(server.listening).toBe(false);
    });
    await expect(app.get(RedisService).ping()).resolves.toBe('PONG');
    letWorkGo();

    const { status, body } = (await answer) as { status: number; body: unknown };

    expect(status).toBe(200);
    expect(body).toMatchObject({ checks: { database: 'up', redis: 'up' } });
    await within(closing, 'the API to stop');
  });

  it('the worker keeps the database and Redis until its last job has finished', async () => {
    const job = hold();

    // On the prototype, because the worker binds `process` as it starts.
    vi.spyOn(HeartbeatProcessor.prototype, 'process').mockImplementation(job.wait);

    const moduleRef = await Test.createTestingModule({ imports: [WorkerAppModule] }).compile();
    const worker = await moduleRef.init();
    const heartbeat = worker.get(HeartbeatProcessor, { strict: false });
    const stopping = vi.spyOn(heartbeat.worker, 'close');

    await worker.get<Queue>(getQueueToken(HEARTBEAT_QUEUE), { strict: false }).add('beat', {});
    await job.started;

    const closing = worker.close();

    // The worker has been told to stop taking jobs, and waits for this one.
    await vi.waitFor(() => {
      expect(stopping).toHaveBeenCalled();
    });
    await expect(worker.get(RedisService).ping()).resolves.toBe('PONG');
    await expect(worker.get(PrismaService).$queryRaw`SELECT 1`).resolves.toBeDefined();
    letWorkGo();
    await within(closing, 'the worker to stop');
  });
});

async function within<T>(promise: Promise<T>, what: string, timeoutMs = 5_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Waited ${String(timeoutMs)} ms for ${what}`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
