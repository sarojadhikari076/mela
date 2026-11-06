import { createDatabaseAdapter, PrismaClient } from '@ticketpulse/db';

import { hashPassword } from './modules/identity/infrastructure/password.js';
import { createStorageClient } from './modules/media/infrastructure/object-storage.js';
import { seedAuditLog } from './seed/audit.js';
import { seedDoor, seedEventManagers } from './seed/door.js';
import { EVENTS } from './seed/event-data.js';
import { seedEvent } from './seed/events.js';
import { seedGuests } from './seed/guests.js';
import { createBuckets, emptyBuckets, seedArtwork } from './seed/images.js';
import { seedIssues } from './seed/issues.js';
import { assertLocalDevelopment } from './seed/local-database.js';
import { seedAttendees, seedOrderAnswers, seedOrders } from './seed/orders.js';
import { seedSecondOrganization } from './seed/organizations.js';
import { seedPlatform } from './seed/platform.js';
import { seedPromoCodes } from './seed/promotions.js';
import { ORGANIZATION, PASSWORD, SEEDED_STRIPE_ACCOUNT, SEEDED_VAT, USERS } from './seed/shared.js';
import { removeTestData } from './seed/test-data.js';
import { seedInvitation, seedUser } from './seed/users.js';

/**
 * The shared test data for local development: run it with `pnpm db:seed`. It is safe to repeat and
 * it leaves anything already there alone, which is why each step checks before it writes.
 * `--remove-test-data` removes what a browser-test run made, and `--reset-storage` empties the
 * buckets first, which only `pnpm db:reset` does.
 *
 * One area per file in `./seed`, and this is the order they run in. The password is written
 * directly, skipping sign-up's length rule, which is why `assertLocalDevelopment` refuses to run
 * against anything but a local database.
 */
async function seed(prisma: PrismaClient, resetStorage: boolean): Promise<void> {
  const password = await hashPassword(PASSWORD);
  const storage = createStorageClient({
    endpoint: process.env.STORAGE_ENDPOINT ?? '',
    region: process.env.STORAGE_REGION ?? '',
    accessKeyId: process.env.STORAGE_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY ?? '',
  });

  if (resetStorage) {
    console.log(`Emptied storage of ${String(await emptyBuckets(storage))} objects.`);
  }

  await createBuckets(storage);

  const organization = await prisma.organization.upsert({
    where: { slug: ORGANIZATION.slug },
    update: {},
    create: ORGANIZATION,
  });

  // Once the owner has changed this, even to "not registered", their choice stays.
  const vatChanged = await prisma.auditLog.findFirst({
    where: { organizationId: organization.id, action: 'VAT_SETTINGS_CHANGED' },
  });

  if (!vatChanged) {
    await prisma.organization.update({ where: { id: organization.id }, data: SEEDED_VAT });
  }

  // A stand-in, so seeded events can publish without a Stripe account. Nothing ever calls Stripe
  // with this id, and a new organisation is how to try real onboarding.
  await prisma.paymentAccount.upsert({
    where: { organizationId: organization.id },
    update: {},
    create: {
      organizationId: organization.id,
      stripeAccountId: SEEDED_STRIPE_ACCOUNT,
      chargesEnabled: true,
      payoutsEnabled: true,
      detailsDue: false,
    },
  });

  for (const user of USERS) {
    const userId = await seedUser(prisma, user, password);

    await prisma.member.upsert({
      where: { organizationId_userId: { organizationId: organization.id, userId } },
      update: { role: user.role },
      create: { organizationId: organization.id, userId, role: user.role },
    });
  }

  const inviter = await prisma.user.findUniqueOrThrow({ where: { email: USERS[0].email } });

  await seedInvitation(prisma, organization.id, inviter.id);
  await seedSecondOrganization(prisma, inviter.id);

  for (const event of EVENTS) {
    await seedEvent(prisma, organization.id, event);
    await seedArtwork(prisma, storage, organization.id, event);
    await seedOrders(prisma, organization.id, event);
  }

  await seedOrderAnswers(prisma, organization.id, 'riverside-festival-2027');
  await seedAttendees(prisma, 'riverside-festival-2027');
  await seedDoor(prisma, organization.id);
  await seedEventManagers(prisma, organization.id);
  await seedGuests(prisma, organization.id);
  await seedIssues(prisma, organization.id);
  await seedAuditLog(prisma, organization.id, inviter);
  await seedPromoCodes(prisma, organization.id);
  await seedPlatform(prisma, password);

  console.log(`Seeded ${organization.name}. Sign in as ${USERS[0].email}.`);
}

const databaseUrl = assertLocalDevelopment(process.env.DATABASE_URL);

const prisma = new PrismaClient({ adapter: createDatabaseAdapter(databaseUrl) });

if (process.argv.includes('--remove-test-data')) {
  console.log(`Removed ${String(await removeTestData(prisma))} test events.`);
} else {
  // `pnpm db:reset` passes this after dropping the database, so no object outlives its row.
  await seed(prisma, process.argv.includes('--reset-storage'));
}

await prisma.$disconnect();
