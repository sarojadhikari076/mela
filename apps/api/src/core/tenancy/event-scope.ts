import { DomainError } from '../errors/domain-error.js';

/** Answers like a missing event, so door staff learn nothing about events they don't work. */
export class EventNotAssignedError extends DomainError {
  readonly code = 'EVENT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Event not found';
}

/** A slug where a route needs an event's id, answered as the missing event it names for them. */
export class EventIdRequiredError extends DomainError {
  readonly code = 'EVENT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Event not found';
}

/**
 * Each tenant-owned model that belongs to one event, and the field that says which. The tenant
 * client limits these to a member's assigned events, so a list can't show what a route refuses.
 */
export const EVENT_SCOPED_FIELDS: Partial<Record<string, string>> = {
  Allocation: 'eventId',
  Event: 'id',
  EventStaff: 'eventId',
  Gate: 'eventId',
  GuestImport: 'eventId',
  InventoryPool: 'eventId',
  IssuedTicket: 'eventId',
  Issue: 'eventId',
  IssueMessage: 'eventId',
  Occurrence: 'eventId',
  OptionChoice: 'eventId',
  OptionGroup: 'eventId',
  Order: 'eventId',
  OrderAnswer: 'eventId',
  OrderItem: 'eventId',
  PromoCode: 'eventId',
  PromoCodeTicket: 'eventId',
  RefundRun: 'eventId',
  Scan: 'eventId',
  TicketAddOn: 'eventId',
  TicketCategory: 'eventId',
  TicketType: 'eventId',
  TicketTypeOptionGroup: 'eventId',
  TicketTypePool: 'eventId',
};
