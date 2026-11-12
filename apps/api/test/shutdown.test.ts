import { once } from 'node:events';
import { Agent, get, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import type { BeforeApplicationShutdown, INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterEach, describe, expect, it } from 'vitest';

import { LiveHub } from '#core/live/live-hub.js';

import { HttpAppModule } from '../src/http-app.module.js';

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
