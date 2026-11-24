import type { Prisma, PrismaClient } from '@mela/db';

import { DAY_MS } from './orders.js';

type Vendor = Omit<Prisma.VendorInterestCreateInput, 'createdAt'> & { daysAgo: number };

/**
 * Seven vendors on the waitlist (decision 1104), so the console's list has one of each: Valley
 * vendors in Nepali and English, one the owner signed up at a visit, one with several services,
 * one with no business name or link, and one outside the Valley. Numbers in 98X ranges that are
 * nobody's (`984000000N`). Writes nothing once any vendor exists.
 */
const VENDORS: Vendor[] = [
  {
    name: 'राम श्रेष्ठ',
    business: 'Patan Frames',
    phone: '+9779840000001',
    categories: ['PHOTO_VIDEO'],
    area: 'LALITPUR',
    link: 'https://www.facebook.com/patanframes',
    note: 'चार जनाको टोली। मङ्सिरका साइत प्रायः भरिन्छन्।',
    source: 'VISIT',
    language: 'ne',
    daysAgo: 1,
  },
  {
    name: 'Anjali Maharjan',
    business: 'Anjali Bridal Studio',
    phone: '+9779840000002',
    email: 'anjali.bridal@example.com',
    categories: ['MAKEUP_MEHENDI', 'DRESS_TAILOR'],
    area: 'KATHMANDU',
    link: 'https://www.instagram.com/anjalibridal',
    note: 'Bridal makeup and mehendi, at home or at my salon in Baneshwor.',
    language: 'en',
    daysAgo: 2,
  },
  {
    name: 'हरि प्रसाद अधिकारी',
    phone: '+9779840000003',
    categories: ['PANDIT'],
    area: 'BHAKTAPUR',
    note: 'विवाह, व्रतबन्ध र पास्नीका संस्कार।',
    source: 'VISIT',
    language: 'ne',
    daysAgo: 3,
  },
  {
    name: 'Suman Tamang',
    business: 'Valley Tent House and Decor',
    phone: '+9779840000004',
    categories: ['DECOR_TENT', 'CATERING'],
    area: 'KATHMANDU',
    link: 'https://www.facebook.com/valleytenthouse',
    language: 'en',
    daysAgo: 5,
  },
  {
    name: 'बिनोद नेपाली',
    business: 'Saptak Panche Baja',
    phone: '+9779840000005',
    categories: ['MUSIC'],
    area: 'LALITPUR',
    note: 'नौ जनाको पञ्चे बाजा, जन्ती यात्रासहित।',
    language: 'ne',
    daysAgo: 8,
  },
  {
    name: 'Kiran Gurung',
    business: 'Lakeside Wedding Films',
    phone: '+9779840000006',
    categories: ['PHOTO_VIDEO'],
    area: 'ELSEWHERE',
    town: 'Pokhara',
    link: 'https://www.tiktok.com/@lakesideweddingfilms',
    language: 'en',
    daysAgo: 12,
  },
  {
    name: 'Utsav Party Palace',
    business: 'Utsav Party Palace',
    phone: '+9779840000007',
    categories: ['VENUE', 'CATERING', 'DECOR_TENT'],
    area: 'KATHMANDU',
    note: 'Already on Mela for bookings; wants venue requests too.',
    language: 'en',
    daysAgo: 20,
  },
];

export async function seedVendorInterest(prisma: PrismaClient): Promise<void> {
  if ((await prisma.vendorInterest.count()) > 0) {
    return;
  }

  await prisma.vendorInterest.createMany({
    data: VENDORS.map(({ daysAgo, ...vendor }) => ({
      ...vendor,
      createdAt: new Date(Date.now() - daysAgo * DAY_MS),
    })),
  });
}
