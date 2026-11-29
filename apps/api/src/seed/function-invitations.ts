import type { InvitationChannel } from '@mela/contracts';
import type { PrismaClient } from '@mela/db';

import { FUNCTIONS_ORGANIZATION_ID } from '#core/occasion-scope/functions-organization.js';

import { FUNCTIONS_HOST_PHONE } from './occasions.js';
import { DAY_MS } from './orders.js';

/**
 * The Pokharels' bratabandha's public invitation (ADR 0015), fixed so the owner can open
 * `/invite/pokharel-01` on the storefront. Eleven characters, as a drawn code is.
 */
export const SEEDED_INVITE_CODE = 'pokharel-01';

const MINUTE_MS = 60_000;

/** `seller@mela.com`, the box office's Sanu Café, invited as a guest who has Mela. */
const GUEST_WITH_MELA = 'seller@mela.com';

type Sent = { daysAgo: number; via: InvitationChannel };

/** A household picked from the host's contacts, which copies it, or one added by hand. */
type SeededHousehold =
  { contact: string; sent?: Sent } | { name: string; invited: number; email: string; sent?: Sent };

/**
 * The bratabandha's guest list as a family has it a few days after pressing "Send invitations":
 * two relatives emailed their links, a guest with Mela sent theirs in the app, and those still to
 * send: one by email, a mobile alone that no account has at a function at home, which Send counts
 * as one it can't reach, and one with neither, whose link the family shares itself.
 */
const HOUSEHOLDS: SeededHousehold[] = [
  { contact: 'Sharmila and Bikash Pokharel', sent: { daysAgo: 3, via: 'EMAIL' } },
  { contact: 'Rajesh Shrestha', sent: { daysAgo: 3, via: 'EMAIL' } },
  { name: 'Sanu Café', invited: 2, email: GUEST_WITH_MELA, sent: { daysAgo: 2, via: 'APP' } },
  { contact: 'Nabin and Pooja KC' },
  { contact: 'हरि पोखरेल परिवार' },
  { contact: 'Sanu Didi' },
];

/**
 * Invitations that travel (ADR 0015), on the Pokharels' bratabandha: its households, some sent by
 * email and one to `seller@mela.com`'s own Invitations, and its public invitation's code. Each
 * household is added once, by its name or its contact, so one the owner added, renamed or removed
 * stays as it is, and the code only where the function has none.
 */
export async function seedFunctionInvitations(prisma: PrismaClient): Promise<void> {
  const hosted = await prisma.occasionMember.findFirst({
    where: { phone: FUNCTIONS_HOST_PHONE, role: 'HOST', occasion: { kind: 'BRATABANDHA' } },
    select: { occasionId: true },
  });
  const host = await prisma.user.findUnique({
    where: { phoneNumber: FUNCTIONS_HOST_PHONE },
    select: { id: true },
  });

  if (!hosted || !host) {
    return;
  }

  const { occasionId } = hosted;

  if (!(await prisma.occasion.findUnique({ where: { inviteCode: SEEDED_INVITE_CODE } }))) {
    await prisma.occasion.updateMany({
      where: { id: occasionId, inviteCode: null },
      data: { inviteCode: SEEDED_INVITE_CODE },
    });
  }

  const now = Date.now();

  for (const [index, seeded] of HOUSEHOLDS.entries()) {
    const fields = await fieldsOf(prisma, host.id, seeded);

    // A contact the owner removed or renamed is theirs to have changed.
    if (!fields) {
      continue;
    }

    const already = await prisma.household.count({
      where: {
        occasionId,
        OR: [{ name: fields.name }, ...(fields.contactId ? [{ contactId: fields.contactId }] : [])],
      },
    });

    if (already > 0) {
      continue;
    }

    const sentAt = seeded.sent ? new Date(now - seeded.sent.daysAgo * DAY_MS) : null;

    await prisma.household.create({
      data: {
        organizationId: FUNCTIONS_ORGANIZATION_ID,
        occasionId,
        ...fields,
        invitedAt: sentAt,
        invitedVia: seeded.sent?.via ?? null,
        createdAt: new Date(now - 5 * DAY_MS + index * MINUTE_MS),
      },
    });
  }
}

/** A household's own fields, copied from the host's contact as picking it does (decision 1126). */
async function fieldsOf(prisma: PrismaClient, userId: string, seeded: SeededHousehold) {
  if (!('contact' in seeded)) {
    const { name, invited, email } = seeded;

    return { contactId: null, name, invited, phone: null, email };
  }

  const contact = await prisma.contact.findFirst({ where: { userId, name: seeded.contact } });

  return contact
    ? {
        contactId: contact.id,
        name: contact.name,
        invited: contact.invited,
        phone: contact.phone,
        email: contact.email,
      }
    : null;
}
