import type { OccasionSummary } from '@mela/contracts';

/**
 * The account's functions that no palace booking stands behind (decision 1112): a palace's own
 * already opens on the family's page, which it is the same function as.
 */
export const plannedOccasions = (list: readonly OccasionSummary[]): OccasionSummary[] =>
  list.filter(({ venueBooked }) => !venueBooked);
