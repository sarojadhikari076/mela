/**
 * Kept apart from the schemas, with no import of zod, like `currency.ts`: the dashboard's menus
 * read it on every page.
 */
/**
 * What an organisation offers (doc 22, decision 670): tickets for its events, its own venue's
 * bookings, or both. One of three rather than a flag for each, so an organisation that offers
 * nothing can't be stored. Tickets come first because every organisation made before venues
 * offers them, which is what the column defaults to.
 */
export const ORGANIZATION_OFFERS = ['TICKETS', 'VENUE', 'BOTH'] as const;

export type OrganizationOffers = (typeof ORGANIZATION_OFFERS)[number];

/** Mela's two product lines (decision 661): selling tickets, and running a venue's bookings. */
export const PRODUCT_LINES = ['tickets', 'venue'] as const;

export type ProductLine = (typeof PRODUCT_LINES)[number];

const LINES: Readonly<Record<OrganizationOffers, readonly ProductLine[]>> = {
  TICKETS: ['tickets'],
  VENUE: ['venue'],
  BOTH: ['tickets', 'venue'],
};

/** Whether an organisation's dashboard shows a product line's pages, and its routes answer. */
export function includesLine(offers: OrganizationOffers, line: ProductLine): boolean {
  return LINES[offers].includes(line);
}
