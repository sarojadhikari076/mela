export { StandingBookings } from './application/standing-bookings.js';
export { VenueReads } from './application/venue-reads.js';
export { VenueReadsModule, VenuesModule } from './venues.module.js';
/**
 * The quote's pricing (decision 677), for P1e's quote in `bookings`, which is built beside it.
 * @public until that slice imports it; knip says so once the tag is no longer needed.
 */
export {
  DiscountTooLargeError,
  HallNotLetError,
  priceQuote,
  type PricedQuote,
  type QuoteLine,
  type QuoteParts,
} from './domain/quote-pricing.js';
