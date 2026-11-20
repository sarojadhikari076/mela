import { randomBytes, randomUUID } from 'node:crypto';

import { buyerDataExportSchema, erasureResultSchema } from '@mela/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { GiftSeal } from '../src/modules/gifts/index.js';
import { BUYER_DATA_REQUESTED_TOPIC } from '../src/modules/privacy/domain/privacy-topics.js';

import { fakeEmails } from './support/emails.js';
import { familyBooking } from './support/family-bookings.js';
import { lookupCodeHandlers } from './support/handlers.js';
import { phoneSaleSteps, startPhoneSale, type PhoneSale } from './support/phone-sale.js';

/**
 * The family pack in My data, by a number the family proved (decision 801). The sagun ledger goes
 * with the booking it was kept at, and the number's own book of what it gave with the number
 * (decision 957); the page from abroad and its blessings go with the booking (decision 965). A
 * booking whose number staff only typed keeps its own.
 */
let phoneSale: PhoneSale;
let handlers: ReturnType<typeof lookupCodeHandlers>;

const emails = fakeEmails();
const { http, nextNumber, e164 } = phoneSaleSteps(() => phoneSale);

type GiftedBooking = { id: string; organizationId: string };

/** A My data code for a number, asked for and texted as the page does. */
async function codeFor(phone: string, purpose: 'access' | 'erasure') {
  await http().post('/v1/buyer-data').send({ phone, country: 'NP', purpose }).expect(202);

  const queued = await phoneSale.prisma.outboxEvent.findFirstOrThrow({
    // This number's own request: files run side by side on one database.
    where: {
      topic: BUYER_DATA_REQUESTED_TOPIC,
      payload: { path: ['phone'], equals: `+977${phone}` },
    },
    orderBy: { id: 'desc' },
  });

  await handlers.buyerData.handle(queued.payload);

  const texted = phoneSale.sms.sent.filter(({ to }) => to === e164(phone)).at(-1)?.text ?? '';

  return /^(\d{6}) /.exec(texted)?.[1] ?? '';
}

const bookingFor = (phone: string, isProved: boolean) =>
  familyBooking(phoneSale.prisma, {
    organizationId: phoneSale.sale.organizationId,
    phone: e164(phone),
    isProved,
  });

/** A gift written at the function's table, sealed as the gifts module seals it (954). */
async function giftAt(booking: GiftedBooking, giver: string) {
  const clientKey = randomUUID();

  await phoneSale.prisma.gift.create({
    data: {
      organizationId: booking.organizationId,
      bookingId: booking.id,
      clientKey,
      sealed: phoneSale.app
        .get(GiftSeal)
        .sealGift(
          { giver, method: 'CASH', amountMinor: 500_100, note: null, writer: null },
          booking.id,
          clientKey,
        ),
      currency: 'NPR',
      writtenAt: new Date('2026-12-05T13:00:00.000Z'),
    },
  });
}

/** What the number's family noted it gave at another household's wedding. */
async function givenBy(phone: string) {
  await phoneSale.prisma.givenGift.create({
    data: {
      ownerPhone: e164(phone),
      sealed: phoneSale.app
        .get(GiftSeal)
        .sealGiven(
          { household: 'Karki family', method: 'QR', amountMinor: 1_000_100, note: null },
          e164(phone),
        ),
      currency: 'NPR',
      givenOn: new Date('2026-02-14T00:00:00.000Z'),
    },
  });
}

beforeAll(async () => {
  phoneSale = await startPhoneSale();
  handlers = lookupCodeHandlers(phoneSale.app, emails.sender, phoneSale.sms.sender);
});

beforeEach(() => {
  phoneSale.sms.reset();
  emails.reset();
});

afterAll(async () => {
  await phoneSale.app.close();
});

describe('My data by phone, and the family pack', () => {
  it('downloads the gifts with the booking they were kept at, and what the family gave', async () => {
    const phone = nextNumber();
    const booking = await bookingFor(phone, true);

    await giftAt(booking, 'Thapa family');
    await givenBy(phone);

    const code = await codeFor(phone, 'access');
    const data = buyerDataExportSchema.parse(
      (await http().post('/v1/buyer-data/export').send({ phone, country: 'NP', code }).expect(200))
        .body,
    );

    expect(data.bookings[0]?.gifts).toEqual([
      {
        giver: 'Thapa family',
        method: 'CASH',
        amountMinor: 500_100,
        note: null,
        writtenAt: '2026-12-05T13:00:00.000Z',
        struck: false,
      },
    ]);
    expect(data.givenGifts).toEqual([
      {
        household: 'Karki family',
        method: 'QR',
        amountMinor: 1_000_100,
        note: null,
        givenOn: '2026-02-14',
      },
    ]);
  });

  it('deletes the ledger with a proved booking, and leaves a typed one’s', async () => {
    const phone = nextNumber();
    const proved = await bookingFor(phone, true);
    const typed = await bookingFor(phone, false);

    await giftAt(proved, 'Thapa family');
    await giftAt(typed, 'Rai family');
    await givenBy(phone);

    const code = await codeFor(phone, 'erasure');
    const result = erasureResultSchema.parse(
      (await http().post('/v1/buyer-data/erasure').send({ phone, country: 'NP', code }).expect(200))
        .body,
    );
    const { prisma } = phoneSale;

    expect(result.gifts).toBe(2);
    expect(await prisma.gift.count({ where: { bookingId: proved.id } })).toBe(0);
    expect(await prisma.gift.count({ where: { bookingId: typed.id } })).toBe(1);
    expect(await prisma.givenGift.count({ where: { ownerPhone: e164(phone) } })).toBe(0);
  });

  it('deletes the page from abroad and its blessings with a proved booking (decision 965)', async () => {
    const phone = nextNumber();
    const proved = await bookingFor(phone, true);
    const typed = await bookingFor(phone, false);
    const { prisma } = phoneSale;

    for (const booking of [proved, typed]) {
      await prisma.abroadPage.create({
        data: {
          organizationId: booking.organizationId,
          bookingId: booking.id,
          key: randomBytes(16).toString('base64url'),
          isOpen: true,
          blessings: { create: { name: 'Asha in Tokyo', message: 'Badhai' } },
        },
      });
    }

    const code = await codeFor(phone, 'erasure');

    await http().post('/v1/buyer-data/erasure').send({ phone, country: 'NP', code }).expect(200);

    expect(await prisma.abroadPage.count({ where: { bookingId: proved.id } })).toBe(0);
    expect(await prisma.blessing.count({ where: { page: { bookingId: proved.id } } })).toBe(0);
    expect(await prisma.abroadPage.count({ where: { bookingId: typed.id } })).toBe(1);
  });
});
