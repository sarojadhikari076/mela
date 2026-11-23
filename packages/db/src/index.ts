import { PrismaPg } from '@prisma/adapter-pg';

export { Prisma, PrismaClient } from './generated/prisma/client.js';
export type { Refund } from './generated/prisma/client.js';

/** `pg` waits for a free connection for ever by default, and a request would hang with it. */
const CONNECTION_TIMEOUT_MS = 10_000;
const IDLE_TIMEOUT_MS = 30_000;
/** Per process. The pooler in front, PgBouncer or Neon's, holds the server connections. */
const DEFAULT_POOL_SIZE = 10;

/**
 * Creates the driver adapter for a long-running server. `pg` over TCP suits our containers, and
 * it talks to Neon's pooled endpoint the same way it talks to the local PgBouncer.
 *
 * The pool is set out in full, not left to `pg`'s defaults: a query that can't get a connection
 * fails after ten seconds, where the default is to wait without limit. Statement, lock and
 * idle-in-transaction timeouts are set on the database by a migration (decision 1056), because a
 * pooler in transaction mode refuses them as connection parameters.
 */
export function createDatabaseAdapter(
  connectionString: string,
  { max = DEFAULT_POOL_SIZE }: { max?: number } = {},
): PrismaPg {
  return new PrismaPg({
    connectionString,
    max,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
    idleTimeoutMillis: IDLE_TIMEOUT_MS,
  });
}
