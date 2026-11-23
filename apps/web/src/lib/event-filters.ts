import { addressParams, type Filters } from '@mela/buyer-core';
import type { Language } from '@mela/contracts';
import { HOME_TIME_ZONE, NEPAL_TIME_ZONE } from '@mela/i18n';

export {
  addressParams,
  dateWindow,
  DATE_PRESETS,
  priceBands,
  readFilters,
  toApiQuery,
  type Filters,
} from '@mela/buyer-core';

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
