import { languageOf, type Language } from '@mela/contracts';
import { formatEventStart, NEPAL_TIME_ZONE } from '@mela/i18n';
import { feeScheduleFor, quoteTicket } from '@mela/pricing';

/**
 * The event every Nepal figure on the marketing pages shows: the seeded Kathmandu gig, so what a
 * visitor sees here is what an organiser finds in the demo data (`apps/api/src/seed/kathmandu.ts`).
 * Invented, like its buyers.
 */
export const EXAMPLE_EVENT = {
  name: 'Dhun Nights: Kathmandu',
  venue: 'Jhamsikhel Music Hall',
  organiser: 'Dhun Live',
  startsAt: '2027-03-20T12:15:00.000Z',
  generalMinor: 150_000,
  frontMinor: 300_000,
  tableMinor: 2_000_000,
} as const;

/** What a buyer pays for one ticket at this price, with Mela's rupee fee passed on, as checkout does. */
export function allInRupees(priceMinor: number): number {
  return quoteTicket(priceMinor, 'PASS_ON', feeScheduleFor('NPR')).buyerPaysMinor;
}

/** When it starts, with Nepal's date beside it, as the event page and the tickets say it. */
export function exampleWhen(locale: string): string {
  const language: Language = languageOf(locale);

  return formatEventStart(EXAMPLE_EVENT.startsAt, { timeZone: NEPAL_TIME_ZONE, language });
}
