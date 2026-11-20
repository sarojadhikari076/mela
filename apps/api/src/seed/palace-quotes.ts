import {
  bookingTermsSchema,
  menuPackageSchema,
  peakPriceSchema,
  venueAddOnSchema,
  type BookingTerms,
} from '@mela/contracts';
import type { PrismaClient } from '@mela/db';
import { bikramSambatOfDate } from '@mela/i18n';

import { priceQuote } from '../modules/venues/index.js';

/**
 * Utsav's quotes (doc 22, P1e): the held Gurung wedding has an open quote waiting for the family,
 * and every confirmed or completed booking the one its family accepted, copied onto the booking as
 * the bookings module copies it, since a booking is only agreed through its quote (decision 911). Priced by the venues module's own `priceQuote`, so the seed's figures
 * are the ones a manager would get. Safe to repeat: a palace with quotes keeps them.
 */

const BASIS_POINTS = 10_000;

/** A family's quote, by the seeded card's names; accepted or still open. */
export type SeedQuote = {
  familyName: string;
  packageName: string;
  plates: number;
  addOns: readonly string[];
  accepted: boolean;
};

/** Which family gets which quote, from the seeded card's names. */
const QUOTES: readonly SeedQuote[] = [
  {
    familyName: 'Gurung family',
    packageName: 'Standard',
    plates: 300,
    addOns: ['Stage decoration'],
    accepted: false,
  },
  {
    familyName: 'Shrestha family',
    packageName: 'Premium',
    plates: 650,
    addOns: ['Stage decoration', 'DJ and sound'],
    accepted: true,
  },
  {
    familyName: 'Karki family',
    packageName: 'Standard',
    plates: 280,
    addOns: ['Stage decoration'],
    accepted: true,
  },
  // 180 guests, quoted at the package's 250-plate minimum, as a small function is.
  { familyName: 'Bhattarai family', packageName: 'Basic', plates: 180, addOns: [], accepted: true },
  {
    familyName: 'Poudel family',
    packageName: 'Standard',
    plates: 320,
    addOns: ['Stage decoration', 'DJ and sound'],
    accepted: true,
  },
];

type Card = Awaited<ReturnType<typeof cardOf>>;

async function cardOf(prisma: PrismaClient, organizationId: string) {
  const where = { organizationId, archivedAt: null };
  const [packages, addOns, peaks, terms, organization] = await Promise.all([
    prisma.menuPackage.findMany({ where }),
    prisma.venueAddOn.findMany({ where }),
    prisma.peakPrice.findMany({ where: { organizationId } }),
    prisma.bookingTerms.findUnique({ where: { organizationId } }),
    prisma.organization.findUniqueOrThrow({ where: { id: organizationId } }),
  ]);

  return {
    packages: packages.map((row) => menuPackageSchema.parse(row)),
    addOns: addOns.map((row) => venueAddOnSchema.parse(row)),
    peaks: peaks.map((row) => peakPriceSchema.parse(row)),
    terms: terms && bookingTermsSchema.parse(terms),
    vatRateBp: organization.vatRateBp,
    currency: organization.currency.trim(),
  };
}

/** The function's day, its hall, and whether it is a saait day. */
type QuotedDay = { date: string; hallName: string; isSaait: boolean };

function priced(
  card: Card,
  terms: BookingTerms,
  quote: SeedQuote,
  { date, hallName, isSaait }: QuotedDay,
) {
  const menuPackage = card.packages.find(({ name }) => name === quote.packageName) ?? null;
  const result = priceQuote({
    vatRateBp: card.vatRateBp,
    hallName,
    rentMinor: null,
    menuPackage,
    addOns: card.addOns
      .filter(({ name }) => quote.addOns.includes(name))
      .map((addOn) => ({ addOn, quantity: 1 })),
    peakPrices: card.peaks,
    day: { bsMonth: bikramSambatOfDate(date)?.month ?? 0, isSaait },
    plates: quote.plates,
    discountMinor: 0,
  });
  const advanceMinor = Math.ceil((result.totalMinor * terms.advanceBp) / BASIS_POINTS);

  return {
    input: {
      packageId: menuPackage?.id ?? null,
      plates: quote.plates,
      addOns: card.addOns
        .filter(({ name }) => quote.addOns.includes(name))
        .map(({ id }) => ({ id, quantity: 1 })),
      discountMinor: 0,
    },
    priced: {
      lines: result.lines,
      plates: result.plates,
      minimumPlates: result.minimumPlates,
      hallIncluded: result.hallIncluded,
      peakName: result.peak?.name ?? null,
    },
    totalMinor: result.totalMinor,
    vatMinor: result.vatMinor,
    advanceMinor,
  };
}

export async function seedPalaceQuotes(
  prisma: PrismaClient,
  organizationId: string,
): Promise<void> {
  if ((await prisma.bookingQuote.count({ where: { organizationId } })) > 0) {
    return;
  }

  await quoteBookings(prisma, organizationId, QUOTES);
}

/** Quotes these families' bookings as the bookings module prices them; accepted ones copied on. */
export async function quoteBookings(
  prisma: PrismaClient,
  organizationId: string,
  quotes: readonly SeedQuote[],
): Promise<void> {
  const card = await cardOf(prisma, organizationId);
  const terms = card.terms;

  if (!terms) {
    return;
  }

  for (const quote of quotes) {
    const booking = await prisma.booking.findFirst({
      where: { organizationId, familyName: quote.familyName },
      include: { hall: { select: { name: true } } },
    });

    if (!booking?.date || !booking.hall) {
      continue;
    }

    const now = new Date();
    // A saait day costs what the card says it does, as the quote service prices it.
    const isSaait = (await prisma.saaitDate.count({ where: { date: booking.date } })) > 0;
    const made = priced(card, terms, quote, {
      date: booking.date.toISOString().slice(0, 10),
      hallName: booking.hall.name,
      isSaait,
    });
    const { id } = await prisma.bookingQuote.create({
      data: {
        organizationId,
        bookingId: booking.id,
        input: made.input,
        priced: made.priced,
        totalMinor: made.totalMinor,
        vatMinor: made.vatMinor,
        vatRateBp: card.vatRateBp,
        advanceMinor: made.advanceMinor,
        currency: card.currency,
        terms,
        acceptedAt: quote.accepted ? now : null,
      },
      select: { id: true },
    });

    if (quote.accepted) {
      await prisma.booking.update({
        where: { id: booking.id },
        data: {
          quote: {
            quoteId: id,
            ...made.priced,
            totalMinor: made.totalMinor,
            vatMinor: made.vatMinor,
          },
          terms,
          totalMinor: made.totalMinor,
          advanceMinor: made.advanceMinor,
          quoteAcceptedAt: now,
          phoneVerifiedAt: now,
        },
      });
    }
  }
}
