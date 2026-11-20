import { randomBytes } from 'node:crypto';

import type { PrismaClient } from '@mela/db';

/**
 * The page from abroad's seed (doc 22, P2e; moment 6): the Shresthas' wedding at Utsav with its
 * page open, a YouTube stream, how to send sagun, and blessings from relatives abroad: five the
 * host let through, two waiting and one hidden, so the host's list and the hall's screen are seen
 * full. Invented people, account and link. The page's key is random, as a real one is; the host
 * reaches it from the family's page.
 */
type SeedBlessing = [name: string, message: string, status: 'PENDING' | 'SHOWN' | 'HIDDEN'];

const BLESSINGS: readonly SeedBlessing[] = [
  ['आशा, टोकियो', 'नयाँ जीवनको धेरै धेरै शुभकामना! टोकियोबाट माया पठाएको छु।', 'SHOWN'],
  ['Bikram dai, Doha', 'Congratulations to you both. Wish I could be there tonight!', 'SHOWN'],
  ['सुनिता र परिवार, लन्डन', 'सुखी दाम्पत्य जीवनको कामना। हामी सबैले लाइभ हेरिरहेका छौं।', 'SHOWN'],
  ['Ramesh mama, Sydney', 'Badhai cha! Sagun pathayeko chu, QR bata.', 'SHOWN'],
  ['प्रिया, टोरन्टो', 'बधाई छ दिदी! चाँडै भेटौंला।', 'SHOWN'],
  ['Kiran, Seoul', 'Many many congratulations from Korea.', 'PENDING'],
  ['हरि काका, दुबई', 'नवदम्पतीलाई आशीर्वाद।', 'PENDING'],
  ['Cheap flights', 'Book cheap flights at example.com', 'HIDDEN'],
];

const MINUTE_MS = 60_000;

/** Safe to repeat: a booking that already has its page is left as it is. */
export async function seedPalaceAbroad(
  prisma: PrismaClient,
  organizationId: string,
): Promise<void> {
  const booking = await prisma.booking.findFirst({
    where: { organizationId, familyName: 'Shrestha family', status: 'CONFIRMED' },
    select: { id: true },
  });

  if (!booking || (await prisma.abroadPage.count({ where: { bookingId: booking.id } })) > 0) {
    return;
  }

  const now = Date.now();

  await prisma.abroadPage.create({
    data: {
      organizationId,
      bookingId: booking.id,
      key: randomBytes(16).toString('base64url'),
      isOpen: true,
      streamUrl: 'https://www.youtube.com/live/shrestha-wedding-2083',
      sagunNote: 'Nabil Bank, Hari Shrestha\nखाता नं. 0123 4567 8901\neSewa: 9841000001',
      blessings: {
        create: BLESSINGS.map(([name, message, status], index) => {
          const at = new Date(now - (BLESSINGS.length - index) * 37 * MINUTE_MS);

          return {
            name,
            message,
            status,
            createdAt: at,
            decidedAt: status === 'PENDING' ? null : new Date(at.getTime() + 5 * MINUTE_MS),
          };
        }),
      },
    },
  });
}
