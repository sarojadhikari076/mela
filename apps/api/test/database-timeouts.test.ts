import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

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

  it('end a statement that runs past its limit', async () => {
    await expect(
      prisma.$transaction(async (transaction) => {
        await transaction.$executeRaw`SET LOCAL statement_timeout = '50ms'`;
        await transaction.$executeRaw`SELECT pg_sleep(1)`;
      }),
    ).rejects.toThrow(/statement timeout/);
  });
});
