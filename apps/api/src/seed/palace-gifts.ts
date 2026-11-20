import { randomUUID } from 'node:crypto';

import type { PrismaClient } from '@mela/db';

import { seal } from '#core/sealing/sealed-text.js';

import { giftContext, giftSealRing, givenContext } from '../modules/gifts/domain/gift-seal-ring.js';

import { grantDelegates } from './palace-family.js';

/**
 * The sagun ledger's seed (doc 22, P2d; moment 5): the Shresthas' wedding at Utsav with 48
 * households' gifts, cash and QR side by side, three gifts in kind and one amount struck out and
 * written again, as the gift table leaves them on the night. A hired writer, Prakash, keeps the
 * table with `GIFT_TABLE` alone; Anish, the son, reads the ledger. The host has noted six gifts the
 * family gave at other households' weddings, so the ledger shows them beside those households.
 * Invented households, numbers and amounts. Sealed as `GiftSeal` seals, so they open as real ones.
 */

type SeedGift = [
  giver: string,
  rupees: number | null,
  method?: 'CASH' | 'QR' | 'GOODS',
  note?: string,
];

const GIFTS: readonly SeedGift[] = [
  ['राम बहादुर कार्की, बानेश्वर', 5_001],
  ['सीता थापा', 2_001, 'QR'],
  ['हरि प्रसाद अधिकारी', 10_001],
  ['Gurung family, Pokhara', 5_001, 'QR'],
  ['कृष्ण मगर', 1_001],
  ['मीना श्रेष्ठ', 3_001],
  ['विष्णु पौडेल', 2_100],
  ['Rai family, Dharan', 5_100, 'QR'],
  ['गीता बस्नेत', null, 'GOODS', 'सुनको औंठी'],
  ['दीपक खड्का', 1_001],
  ['सुरेश लामा', 5_001],
  ['शान्ति भट्टराई', 2_001],
  ['नारायण के.सी.', 11_000, 'QR'],
  ['कमला तामाङ', 1_101],
  ['रमेश न्यौपाने', 2_001],
  ['Joshi family', 10_001, 'QR', 'From Doha'],
  ['सरिता महर्जन', 1_001],
  ['प्रकाश घिमिरे', 5_001],
  ['उमा कोइराला', 3_001, 'QR'],
  ['राजेन्द्र बोहरा', 2_001],
  ['लक्ष्मी पाण्डे', 1_001],
  ['भीम बहादुर राणा', 25_001],
  ['सुनिता दाहाल', 2_100, 'QR'],
  ['गणेश ढकाल', 1_001],
  ['अनिता सापकोटा', null, 'GOODS', 'भाँडाको सेट'],
  ['मोहन कुँवर', 5_001],
  ['Shakya family, Patan', 7_001, 'QR'],
  ['तारा गौतम', 2_001],
  ['दिल बहादुर थापा', 10_001],
  ['रीता भण्डारी', 3_100],
  ['सन्तोष रेग्मी', 5_001, 'QR'],
  ['पार्वती ओली', 1_001],
  ['बिनोद शर्मा', 10_001],
  ['सुमन प्रधान', 2_001, 'QR'],
  ['कल्पना लिम्बू', 1_101],
  ['अर्जुन चौधरी', 5_001],
  ['मञ्जु श्रेष्ठ', null, 'GOODS', 'चाँदीको सिक्का'],
  ['Karki family, Lalitpur', 2_001, 'QR'],
  ['यमुना खत्री', 1_001],
  ['शिव राज जोशी', 5_100],
  ['निर्मला बराल', 2_001],
  ['केशव सुवेदी', 15_001, 'QR'],
  ['पुष्पा राई', 1_001],
  ['तेज बहादुर गुरुङ', 3_001],
  ['सावित्री पोखरेल', 2_001, 'QR'],
  ['दुर्गा प्रसाद लुइँटेल', 5_001],
  ['Pradhan family, Thamel', 2_100],
  ['ज्ञानु के.सी.', 1_001, 'QR'],
];

/** What the Shresthas gave at other households' weddings, beside some of tonight's givers. */
const GIVEN: readonly [household: string, rupees: number, givenOn: string, note: string][] = [
  ['राम बहादुर कार्की, बानेश्वर', 5_001, '2026-02-14', 'छोरीको विवाह'],
  ['हरि प्रसाद अधिकारी', 10_001, '2025-12-05', 'छोराको विवाह'],
  ['Gurung family, Pokhara', 3_001, '2026-04-22', 'Bratabandha'],
  ['भीम बहादुर राणा', 21_001, '2025-11-28', 'छोराको विवाह'],
  ['सुरेश लामा', 5_001, '2026-01-30', 'विवाह'],
  ['Joshi family', 5_001, '2025-06-12', 'Pasni'],
];

const WRITER = { name: 'Prakash Dai (lekhak)', phone: '+9779851000014' };
const SON = '+9779841000011';
const MINUTE_MS = 60_000;

/** 18:30 in Kathmandu on the function's day, when the guests start arriving at the table. */
const tableOpens = (date: Date) => new Date(date.getTime() + (18 * 60 + 30 - 345) * MINUTE_MS);

/** Safe to repeat: a function that already has gifts is left as it is. */
export async function seedPalaceGifts(prisma: PrismaClient, organizationId: string): Promise<void> {
  const secret = process.env.BETTER_AUTH_SECRET;
  const booking = await prisma.booking.findFirst({
    where: { organizationId, familyName: 'Shrestha family', status: 'CONFIRMED' },
    select: { id: true, date: true, familyPhone: true },
  });

  if (
    !secret ||
    !booking?.date ||
    !booking.familyPhone ||
    (await prisma.gift.count({ where: { bookingId: booking.id } })) > 0
  ) {
    return;
  }

  const ring = giftSealRing(secret, process.env.PAYOUT_SEAL_KEYS);
  // The writer is kept if a deleted ledger is seeded again.
  const writer =
    (await prisma.bookingDelegate.findFirst({
      where: { bookingId: booking.id, phone: WRITER.phone, removedAt: null },
    })) ??
    (await prisma.bookingDelegate.create({
      data: {
        organizationId,
        bookingId: booking.id,
        name: WRITER.name,
        phone: WRITER.phone,
        permissions: ['GIFT_TABLE'],
      },
    }));

  // The son reads the ledger too, keeping the money and the guests.
  await grantDelegates(prisma, { bookingId: booking.id, phone: SON }, 'GIFTS');

  const opens = tableOpens(booking.date);
  const rows = GIFTS.map(([giver, rupees, method = 'CASH', note = null], index) => {
    const clientKey = randomUUID();
    // The host wrote the first few before Prakash took over the table.
    const byHost = index < 4;

    return {
      organizationId,
      bookingId: booking.id,
      clientKey,
      writtenBy: byHost ? null : writer.id,
      sealed: seal(
        ring,
        JSON.stringify({
          giver,
          method,
          amountMinor: rupees === null ? null : rupees * 100,
          note,
          writer: byHost ? null : WRITER.name,
        }),
        giftContext(booking.id, clientKey),
      ),
      currency: 'NPR',
      writtenAt: new Date(opens.getTime() + index * 3 * MINUTE_MS),
    };
  });

  // Prakash typed 1,001 for the Thapas' 10,001 a minute before, struck it out and wrote it again.
  const thapas = GIFTS.findIndex(([giver]) => giver === 'दिल बहादुर थापा');
  const mistakeKey = randomUUID();
  const mistakeAt = new Date(opens.getTime() + (thapas * 3 - 1) * MINUTE_MS);

  rows.push({
    organizationId,
    bookingId: booking.id,
    clientKey: mistakeKey,
    writtenBy: writer.id,
    sealed: seal(
      ring,
      JSON.stringify({
        giver: 'दिल बहादुर थापा',
        method: 'CASH',
        amountMinor: 100_100,
        note: null,
        writer: WRITER.name,
      }),
      giftContext(booking.id, mistakeKey),
    ),
    currency: 'NPR',
    writtenAt: mistakeAt,
  });

  await prisma.gift.createMany({ data: rows });
  await prisma.gift.update({
    where: { bookingId_clientKey: { bookingId: booking.id, clientKey: mistakeKey } },
    data: { struckAt: new Date(mistakeAt.getTime() + MINUTE_MS) },
  });

  await prisma.givenGift.createMany({
    data: GIVEN.map(([household, rupees, givenOn, note]) => ({
      ownerPhone: booking.familyPhone ?? '',
      sealed: seal(
        ring,
        JSON.stringify({ household, method: 'CASH', amountMinor: rupees * 100, note }),
        givenContext(booking.familyPhone ?? ''),
      ),
      currency: 'NPR',
      givenOn: new Date(`${givenOn}T00:00:00.000Z`),
    })),
  });
}
