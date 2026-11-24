import { createDatabaseAdapter, PrismaClient } from '@mela/db';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { isLockTimeout } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { createHttpApp } from './support/create-http-app.js';

/**
 * The timeouts a migration sets on the database (decision 1056) reach the API's own sessions,
 * through PgBouncer, which refuses them as connection parameters. A slow statement, a lock nobody
 * frees or a transaction left open then ends instead of holding a pooled connection.
 */
let app: INestApplication<App>;
let prisma: PrismaService;

beforeAll(async () => {
  app = await createHttpApp();
  prisma = app.get(PrismaService);
});

afterAll(async () => {
  await app.close();
});

const setting = async (name: string) => {
  const [row] = await prisma.$queryRaw<
    { value: string }[]
  >`SELECT current_setting(${name}) AS value`;

  return row?.value;
};

describe('the database timeouts', () => {
  it('end a statement after 10s, a lock wait after 3s and an idle transaction after 15s', async () => {
    expect(await setting('statement_timeout')).toBe('10s');
    expect(await setting('lock_timeout')).toBe('3s');
    expect(await setting('idle_in_transaction_session_timeout')).toBe('15s');
  });

  it('end a lock wait that runs past its limit, in words the API answers as busy (1072)', async () => {
    // The lock is held on a client of its own, so a one-connection run (`test:one-connection`)
    // leaves the API's only connection free to wait on it.
    const other = new PrismaClient({
      adapter: createDatabaseAdapter(process.env.DATABASE_URL ?? ''),
    });
    const holding = Promise.withResolvers<undefined>();
    const release = Promise.withResolvers<undefined>();
    const holder = other.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(1072)`;
      holding.resolve(undefined);
      await release.promise;
    });

    await holding.promise;

    const waiter = prisma
      .$transaction(async (transaction) => {
        await transaction.$executeRaw`SET LOCAL lock_timeout = '50ms'`;
        await transaction.$executeRaw`SELECT pg_advisory_xact_lock(1072)`;
      })
      .then(
        () => null,
        (error: unknown) => error,
      );
    const error = await waiter;

    release.resolve(undefined);
    await holder;
    await other.$disconnect();

    expect(error).not.toBeNull();
    expect(isLockTimeout(error)).toBe(true);
  });

  it('end a statement that runs past its limit', async () => {
    await expect(
      prisma.$transaction(async (transaction) => {
        await transaction.$executeRaw`SET LOCAL statement_timeout = '50ms'`;
        await transaction.$executeRaw`SELECT pg_sleep(1)`;
      }),
    ).rejects.toThrow(/statement timeout/);
  });
});
