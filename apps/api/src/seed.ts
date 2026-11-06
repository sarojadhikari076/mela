import { createDatabaseAdapter, PrismaClient } from '@ticketpulse/db';

import { assertLocalDevelopment } from './seed/local-database.js';
import { seed } from './seed/run.js';
import { removeTestData } from './seed/test-data.js';

/**
 * The entry point `pnpm db:seed`, the API image and `scripts/e2e.sh` all name, so it stays at
 * `dist/seed.js`. It does three things and nothing else: refuse a database that is not local,
 * open a client, and run what the arguments ask for. `seed/run.ts` holds the seeding itself, so
 * `apps/api/test/seed.test.ts` can run it against a database of its own without a subprocess.
 */
const databaseUrl = assertLocalDevelopment(process.env.DATABASE_URL);

const prisma = new PrismaClient({ adapter: createDatabaseAdapter(databaseUrl) });

if (process.argv.includes('--remove-test-data')) {
  console.log(`Removed ${String(await removeTestData(prisma))} test events.`);
} else {
  // `pnpm db:reset` passes this after dropping the database, so no object outlives its row.
  await seed(prisma, process.argv.includes('--reset-storage'));
}

await prisma.$disconnect();
