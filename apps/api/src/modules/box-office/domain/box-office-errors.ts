import { DomainError } from '#core/errors/domain-error.js';

/** The event isn't published, or is over, so nothing more is sold at its door. */
export class BoxOfficeClosedError extends DomainError {
  readonly code = 'BOX_OFFICE_CLOSED';
  readonly status = 409;
  readonly title = "This event isn't selling at the box office";
}

/** A ticket that is not active, or not sold on its own, so the box office can't sell it. */
export class BoxOfficeTicketUnavailableError extends DomainError {
  readonly code = 'BOX_OFFICE_TICKET_UNAVAILABLE';
  readonly status = 409;
  readonly title = "That ticket can't be sold at the box office";
}

/** A seller sells only what was set aside for them (decision 457). */
export class NotAllocatedError extends DomainError {
  readonly code = 'NOT_ALLOCATED';
  readonly status = 403;
  readonly title = "You haven't been given any of this ticket to sell";
}

export class AllocationSoldOutError extends DomainError {
  readonly code = 'ALLOCATION_SOLD_OUT';
  readonly status = 409;
  readonly title = "You've sold all of this ticket that was set aside for you";
}

/** A device's key names one sale, so it can't be spent on another event. */
export class SaleKeyReusedError extends DomainError {
  readonly code = 'SALE_KEY_REUSED';
  readonly status = 409;
  readonly title = 'That sale was already made for another event';
}

/** Only a member assigned to events sells from an allocation (decision 457). */
export class NotASellerError extends DomainError {
  readonly code = 'NOT_A_SELLER';
  readonly status = 422;
  readonly title = 'Only sellers, door staff and event managers can be given tickets to sell';
}

export class AllocationBelowSoldError extends DomainError {
  readonly code = 'ALLOCATION_BELOW_SOLD';
  readonly status = 422;
  readonly title = "That's fewer than they have already sold";
}
