/*
 * The buyer's rules, run by the storefront and by Mela alike (doc 23's B3 and B4): what a basket
 * holds and which lines it becomes, the price line on an event card, the contact a checkout needs
 * and the tickets it can name, and what a provider's return address says. Prices stay the API's
 * (rule 2 in doc 00): nothing here prices a ticket, it only counts what the API published.
 */
export {
  addOnLimit,
  basketSummary,
  changeQuantity,
  EMPTY_ANSWER,
  findMissingAnswer,
  firstMissingAnswer,
  quantityOf,
  toLines,
  type Answer,
  type Basket,
  type BasketSummary,
  type ItemAnswers,
  type MissingAnswer,
} from './basket.js';
export { cardPrice, type CardPrice } from './card-price.js';
export {
  addressParams,
  CATEGORY_SLUGS,
  dateWindow,
  DATE_PRESETS,
  priceBands,
  readFilters,
  startOfDay,
  toApiQuery,
  type DatePreset,
  type Filters,
  type PriceBand,
} from './event-filters.js';
export { asStored, contactProblemOf, countryFor, phoneCountryFor } from './details-contact.js';
export { holdClock, type HoldClock } from './hold-clock.js';
export { paymentReturn, type PaymentReturn } from './payment-return.js';
export { ticketPlaces, type TicketPlace } from './ticket-places.js';
