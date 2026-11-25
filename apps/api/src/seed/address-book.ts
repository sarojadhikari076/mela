import { standInEmailOf } from '@mela/contracts';
import type { PrismaClient } from '@mela/db';

import { FUNCTIONS_HOST_PHONE } from './occasions.js';

type SeededContact = { name: string; invited: number; phone?: string; tags: string[] };

const MAITI = 'माइती';
const GHAR = 'घरतिर';
const OFFICE = 'अफिस';
const NEIGHBOURS = 'छिमेकी';

/**
 * The relatives, colleagues and neighbours the Pokharels' host keeps (ADR 0014, decision 1126), by
 * the tags a family uses, so Mine's Contacts and Mela's "Invite from contacts" (decision 1127) have
 * a book to pick from. Some have a mobile, as a family's list does.
 */
const ADDRESS_BOOK: SeededContact[] = [
  { name: 'हरि पोखरेल परिवार', invited: 5, phone: '+9779841000021', tags: [GHAR] },
  { name: 'Sharmila and Bikash Pokharel', invited: 4, phone: '+9779841000022', tags: [GHAR] },
  { name: 'ठूलोबुबा, भक्तपुर', invited: 6, tags: [GHAR] },
  { name: 'Bhandari family, Dhulikhel', invited: 5, phone: '+9779851000023', tags: [MAITI] },
  { name: 'मामा घर, बनेपा', invited: 7, phone: '+9779851000024', tags: [MAITI] },
  { name: 'Sanu Didi', invited: 3, tags: [MAITI] },
  { name: 'Rajesh Shrestha', invited: 2, phone: '+9779801000025', tags: [OFFICE] },
  { name: 'Nabin and Pooja KC', invited: 2, tags: [OFFICE] },
  { name: 'Anita Gurung', invited: 1, phone: '+9779801000026', tags: [OFFICE] },
  { name: 'Thapa family, next door', invited: 4, tags: [NEIGHBOURS] },
  { name: 'तामाङ परिवार', invited: 5, phone: '+9779861000027', tags: [NEIGHBOURS] },
  { name: 'Pandit Krishna Prasad', invited: 1, phone: '+9779841000028', tags: [] },
];

/**
 * The Pokharels' host as an account that signs in by a code to their mobile (decision 1123), with
 * the stand-in address such an account has, and its address book. Writes no contact once the
 * account has one, so the owner's own changes stay.
 */
export async function seedAddressBook(prisma: PrismaClient): Promise<void> {
  const { id: userId } = await prisma.user.upsert({
    where: { phoneNumber: FUNCTIONS_HOST_PHONE },
    update: {},
    create: {
      name: 'Gita Pokharel',
      email: standInEmailOf(FUNCTIONS_HOST_PHONE),
      phoneNumber: FUNCTIONS_HOST_PHONE,
      phoneNumberVerified: true,
      language: 'ne',
    },
  });

  if ((await prisma.contact.count({ where: { userId } })) > 0) {
    return;
  }

  await prisma.contact.createMany({
    data: ADDRESS_BOOK.map(({ name, invited, phone, tags }) => ({
      userId,
      name,
      invited,
      phone: phone ?? null,
      tags,
    })),
  });
}
