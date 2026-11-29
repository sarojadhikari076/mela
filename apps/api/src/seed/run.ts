import type { PrismaClient } from '@mela/db';

import { createStorageClient } from '../modules/media/infrastructure/object-storage.js';

import { seedAddressBook } from './address-book.js';
import { seedAuditLog } from './audit.js';
import { seedBoxOffice } from './box-office.js';
import { seedComplaints } from './complaints.js';
import { seedDiaspora } from './diaspora.js';
import { seedDiscovery } from './discovery.js';
import { seedDoor, seedEventManagers } from './door.js';
import { EVENTS } from './event-data.js';
import { seedEvent } from './events.js';
import { seedFunctionInvitations } from './function-invitations.js';
import { seedGuests } from './guests.js';
import { createBuckets, emptyBuckets, seedArtwork } from './images.js';
import { seedInvoices } from './invoices.js';
import { seedIssues } from './issues.js';
import { seedKathmandu } from './kathmandu.js';
import { seedLedger } from './ledger.js';
import { seedOccasions } from './occasions.js';
import { seedAttendees, seedOrderAnswers, seedOrders } from './orders.js';
import { seedSecondOrganization } from './organizations.js';
import { seedOrganizerChecks } from './organizer-checks.js';
import { seedPalaceBookStates } from './palace-book-states.js';
import { seedPalaceWeek, seedQuietVenue } from './palace-forward-book.js';
import { seedPalace } from './palace.js';
import { seedPayouts } from './payouts.js';
import { seedPlatform } from './platform.js';
import { seedAnnouncements, seedPolicies, seedTermsAccepted } from './policies.js';
import { seedPromoCodes } from './promotions.js';
import { seedRefundsByHand } from './refunds-by-hand.js';
import { ORGANIZATION, SEEDED_STRIPE_ACCOUNT, SEEDED_VAT, USERS } from './shared.js';
import { seedTicketsBySms } from './sms.js';
import { seedInvitation, seedPreferences, seedUser } from './users.js';
import { seedVendorInterest } from './vendor-interest.js';

/**
 * The shared test data for local development: run it with `pnpm db:seed`. It is safe to repeat and
 * it leaves anything already there alone, which is why each step checks before it writes.
 * `--remove-test-data` removes what a browser-test run made, and `--reset-storage` empties the
 * buckets first, which only `pnpm db:reset` does.
 *
 * One area per file in `./seed`, and this is the order they run in. It writes rows directly,
 * which is why `assertLocalDevelopment` refuses to run against anything but a local database.
 * Everyone it makes signs in by a code to their address or mobile, which lands in Mailpit.
 */
export async function seed(prisma: PrismaClient, resetStorage: boolean): Promise<void> {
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
    const userId = await seedUser(prisma, user);

    await prisma.member.upsert({
      where: { organizationId_userId: { organizationId: organization.id, userId } },
      update: { role: user.role },
      create: { organizationId: organization.id, userId, role: user.role },
    });
  }

  await seedPreferences(prisma);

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
  await seedPlatform(prisma);
  await seedDiaspora(prisma);
  await seedKathmandu(prisma);
  await seedTicketsBySms(prisma);
  await seedBoxOffice(prisma);
  await seedLedger(prisma);
  await seedOrganizerChecks(prisma, storage);
  await seedPayouts(prisma);
  await seedInvoices(prisma);
  await seedRefundsByHand(prisma);
  await seedAnnouncements(prisma);
  await seedDiscovery(prisma, storage);
  await seedComplaints(prisma);
  await seedVendorInterest(prisma);
  await seedOccasions(prisma);
  await seedAddressBook(prisma);
  // After the address book, whose contacts its households are picked from, and the box office's
  // seller, who is one of its guests.
  await seedFunctionInvitations(prisma);
  const palaceId = await seedPalace(prisma);

  await seedPalaceWeek(prisma, palaceId);
  // After the forward book's week, so it keeps the days it books and these take others (730).
  await seedPalaceBookStates(prisma, palaceId);
  await seedQuietVenue(prisma);
  // Last, so every organisation it names exists, the palaces included.
  await seedPolicies(prisma);
  await seedTermsAccepted(prisma);

  console.log(`Seeded ${organization.name}. Sign in as ${USERS[0].email}.`);
}
