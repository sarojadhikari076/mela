import {
  addressParams,
  readFilters,
  toApiQuery,
  type DatePreset,
  type Filters,
} from '@mela/buyer-core';

import type { EventQuery } from '../../shared/public-events';

import { placeQuery, type Place } from './place';

/**
 * A listing as a route's parameters, in the storefront's own words (decision 529), so a link to
 * `/events?when=weekend&city=pokhara` opens the same listing in Mela as on the web. `abroad` is
 * Mela's own: the storefront offers it as a page of its own rather than a filter.
 */
export type ListingParams = Record<string, string>;

export function listingParams(filters: Filters, place: Place): ListingParams {
  const placed: Filters =
    place.kind === 'city' && filters.city === undefined
      ? { ...filters, city: place.slug }
      : filters;

  return {
    ...Object.fromEntries(addressParams(placed)),
    ...(place.kind === 'abroad' && { abroad: 'true' }),
  };
}

export type Listing = { filters: Filters; isAbroad: boolean };

/** A route's parameters read back, keeping only what's a filter Mela knows. */
export function readListing(params: Record<string, string | string[] | undefined>): Listing {
  return { filters: readFilters(params), isAbroad: params.abroad === 'true' };
}

type ListingContext = { now: Date; timeZone: string };

/** The listing as the API's question: its filters, with each date window in the place's zone. */
export function listingQuery({ filters, isAbroad }: Listing, context: ListingContext): EventQuery {
  // The list pages itself, so a cursor a link carried is no part of the question.
  const query = toApiQuery({ ...filters, cursor: undefined }, context);

  return { ...query, ...(isAbroad && placeQuery({ kind: 'abroad' })) };
}

/** The day chips Discover offers, in the order a buyer thinks of them. */
export const DAY_CHIPS: readonly DatePreset[] = ['today', 'tomorrow', 'weekend', 'week'];
