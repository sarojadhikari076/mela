import { createDatabaseAdapter, PrismaClient } from '@ticketpulse/db';
import { inject } from 'vitest';

/**
 * A database of this test file's own, cloned from the migrated template in about a fifth of a
 * second. Call it **before** `createHttpApp()`, because the app reads `DATABASE_URL` when it is
 * built.
 *
 * **Why a file would want one.** Most integration tests share one database happily: they create
 * their own organisation and never look outside it, and the tenant client makes that true rather
 * than hoped for. Three do not, and doc 18's Phase 5 names them — the ones that drive a **global
 * sweep** with a **mocked clock**:
 *
 * | File | What it drives |
 * |---|---|
 * | `holds.test.ts` | `HoldsService.expireDue`, which expires every tenant's due holds |
 * | `refunds.test.ts` | `RefundSettlement.sweep` and `RefundRunsService.advance` |
 * | `reconciliation.test.ts` | the open-payment and connected-account sweeps |
 *
 * Both halves are needed for the damage. The sweep is unscoped, which is correct — in production
 * one worker expires everybody's holds. The clock is moved sixteen minutes forward, which is also
 * correct, since waiting is not a test. Together, on a shared database with 48 other files
 * running beside them, they expire **other files' live holds**, and the file that fails is
 * whichever one happened to be mid-checkout. It had not bitten yet, which is the worst kind of
 * bug to leave: it would arrive on a loaded machine, once, and look like a flake.
 *
 * Scoping the sweep was the other option and was rejected: a parameter that only tests pass makes
 * the test prove something production never does, and the whole value of these tests is that the
 * sweep really is global.
 */
export async function useOwnDatabase(name: string): Promise<() => Promise<void>> {
  const adminUrl = inject('directDatabaseUrl');
  const template = inject('templateDatabase');
  const database = `ticketpulse_${name}`;
  const admin = new PrismaClient({ adapter: createDatabaseAdapter(adminUrl) });

  await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
  await admin.$executeRawUnsafe(`CREATE DATABASE ${database} TEMPLATE ${template}`);
  await admin.$disconnect();

  const url = new URL(adminUrl);

  url.pathname = `/${database}`;
  // Not through PgBouncer: it is pooled against one database, and this is a different one. These
  // files test sweeps and clocks, not connection pooling, which `transactions.test.ts` covers.
  process.env.DATABASE_URL = url.toString();

  return async () => {
    const cleaner = new PrismaClient({ adapter: createDatabaseAdapter(adminUrl) });

    await cleaner.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    await cleaner.$disconnect();
  };
}
