import type { PrismaClient } from '@mela/db';

import { seedPalaceAbroad } from './palace-abroad.js';
import { seedPalaceBookings } from './palace-bookings.js';
import { seedPalaceFamily } from './palace-family.js';
import { seedPalaceGifts } from './palace-gifts.js';
import { seedPalaceGuests } from './palace-guests.js';
import { seedPalacePayments } from './palace-payments.js';
import { seedPalacePriceCard } from './palace-price-card.js';
import { seedPalaceQuotes } from './palace-quotes.js';
import { USERS } from './shared.js';
import { seedUser } from './users.js';

/**
 * A Lalitpur party palace (doc 22): a venue that sells no tickets, so the dashboard's venue menus
 * can be seen alone (decision 670). The name, place and people are invented. Its owner reads the
 * dashboard in Nepali, as a palace's staff would; the shared accounts join it too, in the roles
 * doc 22 gives them at a venue, so each role's view of it is a switch of organisation away.
 */
const PALACE = {
  owner: { name: 'Sita Shrestha', email: 'sita@utsavpalace.example' },
  organization: {
    name: 'Utsav Party Palace',
    slug: 'utsav-party-palace',
    brandColor: 'ORANGE',
    currency: 'NPR',
    country: 'NP',
    timeZone: 'Asia/Kathmandu',
    offers: 'VENUE',
    // VAT-registered, as a palace of its size is, so a quote shows the VAT inside one total
    // (decision 664). An invented PAN, as Dhun Live's is.
    vatNumber: '609876543',
    vatRateBp: 1_300,
  },
} as const;

/**
 * `admin@` runs it with the owner, `manager@` books, `finance@` takes the money, and `door@` works
 * the floor from the function sheets (decision 680).
 */
const SHARED_ROLES = [
  { email: USERS[0].email, role: 'admin' },
  { email: USERS[1].email, role: 'event_manager' },
  { email: USERS[2].email, role: 'finance' },
  { email: USERS[3].email, role: 'door_staff' },
] as const;

/** Safe to repeat: the organisation is made once, and memberships are added if missing. */
export async function seedPalace(prisma: PrismaClient, password: string): Promise<string> {
  const ownerId = await seedUser(prisma, PALACE.owner, password);

  await prisma.user.update({ where: { id: ownerId }, data: { language: 'ne' } });

  const organization = await prisma.organization.upsert({
    where: { slug: PALACE.organization.slug },
    update: {},
    create: { ...PALACE.organization, members: { create: { userId: ownerId, role: 'owner' } } },
  });

  for (const { email, role } of SHARED_ROLES) {
    const user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      await prisma.member.upsert({
        where: { organizationId_userId: { organizationId: organization.id, userId: user.id } },
        update: {},
        create: { organizationId: organization.id, userId: user.id, role },
      });
    }
  }

  await seedPalacePriceCard(prisma, organization.id);
  await seedPalaceBookings(prisma, organization.id);
  await seedPalaceQuotes(prisma, organization.id);
  await seedPalacePayments(prisma, organization.id);
  await seedPalaceFamily(prisma, organization.id);
  await seedPalaceGuests(prisma, organization.id);
  await seedPalaceGifts(prisma, organization.id);
  await seedPalaceAbroad(prisma, organization.id);

  return organization.id;
}
