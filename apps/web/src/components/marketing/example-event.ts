import { languageOf, type CurrencyCode, type Language } from '@mela/contracts';
import { eventStart, NEPAL_TIME_ZONE } from '@mela/i18n';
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

/**
 * The diaspora figure's event: the seeded Sydney show (`discovery-data.ts`), sold by card, which is
 * what production takes today (decision 780).
 */
export const EXAMPLE_ABROAD = {
  name: 'Asha Gurung Live in Sydney',
  venue: 'Marrickville Town Hall',
  startsAt: '2027-04-10T09:00:00.000Z',
  timeZone: 'Australia/Sydney',
  currency: 'AUD',
  generalMinor: 5_500,
  frontMinor: 8_900,
} as const;

/** What a buyer pays for one ticket at this price, with Mela's fee passed on, as checkout does. */
export function allIn(priceMinor: number, currency: CurrencyCode): number {
  return quoteTicket(priceMinor, 'PASS_ON', feeScheduleFor(currency)).buyerPaysMinor;
}

/** As `allIn`, in rupees, which every Nepal figure is priced in. */
export function allInRupees(priceMinor: number): number {
  return allIn(priceMinor, 'NPR');
}

/** When it starts, with Nepal's date beside it, as the event page and the tickets say it. */
export function exampleWhen(locale: string, abroad = false): string {
  const language: Language = languageOf(locale);
  const { startsAt, timeZone } = abroad
    ? EXAMPLE_ABROAD
    : { startsAt: EXAMPLE_EVENT.startsAt, timeZone: NEPAL_TIME_ZONE };

  return eventStart(startsAt, { timeZone, language }).text;
}
