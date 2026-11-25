/*
 * The buyer's rules, run by the storefront and by Mela alike (doc 23's B3 to B5): what a basket
 * holds and which lines it becomes, the price line on an event card, the contact a checkout needs
 * and the tickets it can name, and what a provider's return address says; and a family's (doc 22's
 * family pack): the gift table's book and when it opens, the ledger's spreadsheet, and when a
 * function starts for a relative abroad. Prices stay the API's (rule 2 in doc 00): nothing here
 * prices a ticket, it only counts what the API published.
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
export { abroadLink, clockIn, startInstant } from './abroad-time.js';
export { familyFailure, shortPhone, type FamilyFailure } from './family-access.js';
export {
  acknowledge,
  applyTableChange,
  changeWaiting,
  dropWaiting,
  isComplete,
  isWithinOfflineWindow,
  proofNumber,
  rupeesTyped,
  strikeSent,
  waitingCount,
  waitingOps,
  writeEntry,
  type GiftFields,
  type TableBook,
  type TableChange,
  type TableEntry,
  type TableFunction,
} from './gift-table.js';
export { holdClock, type HoldClock } from './hold-clock.js';
export {
  ledgerCsv,
  ledgerCsvWords,
  type LedgerCsvWords,
  type LedgerWordKey,
} from './ledger-csv.js';
export { paymentReturn, type PaymentReturn } from './payment-return.js';
export {
  beforeOpening,
  giftsAccess,
  isGiftTableOpen,
  openedTable,
  shutTable,
  type GiftsAccess,
  type OpenedTable,
  type TableAnswer,
  type TableAsk,
  type TableOpening,
} from './table-opening.js';
export { ticketPlaces, type TicketPlace } from './ticket-places.js';
