import { DomainError } from '../../../core/errors/domain-error.js';

/** Says nothing about how many are left. See doc 14, decision 120. */
export class TicketsUnavailableError extends DomainError {
  readonly code = 'TICKETS_UNAVAILABLE';
  readonly status = 409;
  readonly title = "Those tickets aren't available any more";
}

export class BasketInvalidError extends DomainError {
  readonly code = 'BASKET_INVALID';
  readonly status = 422;
  readonly title = "That selection can't be bought";
}
