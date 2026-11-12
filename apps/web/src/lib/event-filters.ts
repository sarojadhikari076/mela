import type { PublicEventQuery } from '@mela/api-client';
import { EVENT_TYPES, type EventType, type Language } from '@mela/contracts';
import { HOME_TIME_ZONE, NEPAL_TIME_ZONE } from '@mela/i18n';

/**
 * The listing's filters as they live in the address (decision 529): readable words rather than
 * the API's values, so a link to "gigs in Pokhara this weekend" says so, and every filter is a
 * plain link that works before any JavaScript arrives.
 */
export const DATE_PRESETS = ['today', 'tomorrow', 'weekend', 'week', 'month'] as const;
export type DatePreset = (typeof DATE_PRESETS)[number];

const CATEGORY_SLUGS: Record<EventType, string> = {
  FESTIVAL: 'festivals',
  GIG: 'gigs',
  CONFERENCE: 'conferences',
  CLUB_NIGHT: 'club-nights',
  THEATRE: 'theatre',
  SPORT: 'sport',
  COMMUNITY: 'community',
  OTHER: 'other',
};

/**
 * Top prices to offer, in major units, for each currency the shown events are sold in. A band
 * carries its currency in the address, `under-2500-NPR`, because a number alone means nothing
 * across rupees and pounds (decision 525).
 */
const PRICE_BANDS: Partial<Record<string, readonly number[]>> = {
  NPR: [1000, 2500, 5000],
  AUD: [30, 60, 100],
  GBP: [20, 50, 100],
};

export type Filters = {
  q?: string;
  city?: string;
  category?: EventType;
  when?: DatePreset;
  /** `free`, or `under-<major units>-<currency>`. */
  price?: string;
  cursor?: string;
};

type SearchParams = Record<string, string | string[] | undefined>;

const MINOR_UNITS = 100;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PRICE = /^(free|under-\d{1,7}-[A-Z]{3})$/;
const DAY_MS = 86_400_000;

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const categoryOf = (slug: string | undefined) =>
  EVENT_TYPES.find((type) => CATEGORY_SLUGS[type] === slug);

/** Whatever the address holds, kept only where it is a filter we know; the rest is ignored. */
export function readFilters(params: SearchParams): Filters {
  const q = one(params.q)?.trim().slice(0, 100);
  const city = one(params.city);
  const when = one(params.when);
  const price = one(params.price);
  const cursor = one(params.cursor);

  return {
    ...(q && { q }),
    ...(city && SLUG.test(city) && { city }),
    ...(categoryOf(one(params.category)) && { category: categoryOf(one(params.category)) }),
    ...(DATE_PRESETS.find((preset) => preset === when) && { when: when as DatePreset }),
    ...(price && PRICE.test(price) && { price }),
    ...(cursor && cursor.length <= 200 && { cursor }),
  };
}

/** The filters as the address writes them, in their order, the category as its word. */
export function addressParams(filters: Filters): [string, string][] {
  return Object.entries(filters).flatMap(([key, value]: [string, string | undefined]) =>
    value === undefined || value === ''
      ? []
      : [[key, key === 'category' ? CATEGORY_SLUGS[value as EventType] : value]],
  );
}

/** The address for these filters with `change` applied. Any change starts again at page one. */
export function filtersHref(filters: Filters, change: Partial<Filters> = {}): string {
  const query = new URLSearchParams(
    addressParams({ ...filters, cursor: undefined, ...change }),
  ).toString();

  return query ? `/events?${query}` : '/events';
}

/**
 * Where a day begins when no city says (decision 531): Nepal for a Nepali reader, the UK, where
 * Mela's other buyers are, for an English one.
 */
export const listingZone = (language: Language) =>
  language === 'ne' ? NEPAL_TIME_ZONE : HOME_TIME_ZONE;

export type PriceBand = { value: string; amountMinor: number; currency: string };

/** The bands for each currency among `currencies`, as filter values and as money to show. */
export function priceBands(currencies: Iterable<string>): PriceBand[] {
  return [...new Set(currencies)].flatMap((currency) =>
    (PRICE_BANDS[currency] ?? []).map((band) => ({
      value: `under-${String(band)}-${currency}`,
      amountMinor: band * MINOR_UNITS,
      currency,
    })),
  );
}

/** Minutes `timeZone` is ahead of UTC at `at`. */
function offsetMinutes(at: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(at);
  const part = (type: string) => Number(parts.find((each) => each.type === type)?.value);
  const local = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute'),
  );

  return Math.round((local - at) / 60_000);
}

/** Midnight at the start of the day `at` falls on in `timeZone`, as an instant. */
export function startOfDay(at: Date, timeZone: string): Date {
  const shifted = new Date(at.getTime() + offsetMinutes(at.getTime(), timeZone) * 60_000);
  const midnight = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate());

  return new Date(midnight - offsetMinutes(midnight, timeZone) * 60_000);
}

const addDays = (day: Date, days: number, timeZone: string) =>
  startOfDay(new Date(day.getTime() + days * DAY_MS + DAY_MS / 2), timeZone);

/**
 * A preset as a window of whole days in `timeZone`, from midnight to midnight, so the same day
 * always asks the API the same question and the storefront's cache can answer it. The weekend is
 * Saturday and Sunday, today included when it is one of them.
 */
export function dateWindow(preset: DatePreset, now: Date, timeZone: string) {
  const today = startOfDay(now, timeZone);
  const weekday = new Date(
    today.getTime() + offsetMinutes(today.getTime(), timeZone) * 60_000,
  ).getUTCDay();

  switch (preset) {
    case 'today':
      return { from: today, to: addDays(today, 1, timeZone) };
    case 'tomorrow':
      return { from: addDays(today, 1, timeZone), to: addDays(today, 2, timeZone) };
    case 'weekend': {
      const saturday =
        weekday === 0 ? addDays(today, -1, timeZone) : addDays(today, 6 - weekday, timeZone);

      return { from: weekday === 0 ? today : saturday, to: addDays(saturday, 2, timeZone) };
    }
    case 'week':
      return { from: today, to: addDays(today, 7, timeZone) };
    case 'month': {
      const local = new Date(today.getTime() + offsetMinutes(today.getTime(), timeZone) * 60_000);
      const days = new Date(
        Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 0),
      ).getUTCDate();

      return { from: today, to: addDays(today, days - local.getUTCDate() + 1, timeZone) };
    }
  }
}

type QueryContext = { now: Date; timeZone: string };

/** The filters as the API's query. */
export function toApiQuery(filters: Filters, { now, timeZone }: QueryContext) {
  const { q, city, category, when, price, cursor } = filters;
  const window = when && dateWindow(when, now, timeZone);
  const [, top, currency] = price?.split('-') ?? [];

  return {
    ...(q && { q }),
    ...(city && { city }),
    ...(category && { category }),
    ...(window && { from: window.from.toISOString(), to: window.to.toISOString() }),
    ...(price === 'free' && { price: 'FREE' as const }),
    ...(top && currency && { maxPrice: Number(top) * MINOR_UNITS, currency }),
    ...(cursor && { cursor }),
  } satisfies PublicEventQuery;
}
