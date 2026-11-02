import { PrismaPg } from '@prisma/adapter-pg';

export { Prisma, PrismaClient } from './generated/prisma/client.js';
export type { Refund } from './generated/prisma/client.js';

/**
 * Creates the driver adapter for a long-running server. `pg` over TCP suits our containers, and
 * it talks to Neon's pooled endpoint the same way it talks to the local PgBouncer.
 */
export function createDatabaseAdapter(connectionString: string): PrismaPg {
  return new PrismaPg({ connectionString });
}
