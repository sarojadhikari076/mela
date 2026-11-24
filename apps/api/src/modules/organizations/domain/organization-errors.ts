import { DomainError } from '#core/errors/domain-error.js';

export class OrganizationNotFoundError extends DomainError {
  readonly code = 'ORGANIZATION_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Organisation not found';
}

export class MemberNotFoundError extends DomainError {
  readonly code = 'MEMBER_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Team member not found';
}

export class RoleNotAllowedError extends DomainError {
  readonly code = 'ROLE_NOT_ALLOWED';
  readonly status = 403;
  readonly title = "Your role can't do that";
}

export class AlreadyMemberError extends DomainError {
  readonly code = 'ALREADY_MEMBER';
  readonly status = 409;
  readonly title = 'That person is already on your team';
}

export class InvitationAlreadyPendingError extends DomainError {
  readonly code = 'INVITATION_ALREADY_PENDING';
  readonly status = 409;
  readonly title = 'That person has already been invited';
}

export class InvitationNotFoundError extends DomainError {
  readonly code = 'INVITATION_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Invitation not found';
}

export class InvitationUnavailableError extends DomainError {
  readonly code = 'INVITATION_UNAVAILABLE';
  readonly status = 409;
  readonly title = 'This invitation can no longer be used';
}

export class InvitationWrongAccountError extends DomainError {
  readonly code = 'INVITATION_WRONG_ACCOUNT';
  readonly status = 403;
  readonly title = 'This invitation is for a different email address';
}

export class OrganizationSlugTakenError extends DomainError {
  readonly code = 'ORGANIZATION_SLUG_TAKEN';
  readonly status = 409;
  readonly title = 'That web address is already taken';
}

export class OrganizationSuspendedError extends DomainError {
  readonly code = 'ORGANIZATION_SUSPENDED';
  readonly status = 403;
  readonly title = 'Mela has suspended this organisation, so it can only read and refund';
}

/**
 * Decision 670: tickets stay in the menus while an event is still to come, so its orders, door and
 * refunds can't drop out of sight while buyers can still buy.
 */
export class TicketsStillSellingError extends DomainError {
  readonly code = 'TICKETS_STILL_SELLING';
  readonly status = 409;
  readonly title = 'An event is still to come, so tickets can’t be switched off yet';
}

/**
 * Decision 1066: a standing booking's quote, advance and payments are in the currency it was
 * agreed in, and a payment is recorded in the venue's, so the venue keeps its currency until no
 * booking from today on stands.
 */
export class BookingsStillStandingError extends DomainError {
  readonly code = 'BOOKINGS_STILL_STANDING';
  readonly status = 409;
  readonly title = 'Bookings from today on are in this currency, so it can’t change yet';

  constructor(count: number) {
    super(
      count === 1
        ? '1 booking from today on is held or confirmed in this currency. Finish, release or cancel it first.'
        : `${String(count)} bookings from today on are held or confirmed in this currency. Finish, release or cancel them first.`,
      { count },
    );
  }
}

/** Decision 767: an organisation can't be left with nobody to answer for what it still owes. */
export class AccountDeletionBlockedError extends DomainError {
  readonly code = 'ACCOUNT_DELETION_BLOCKED';
  readonly status = 409;
  readonly title = 'Transfer or close your organisations first';
}

/** An organisation is never left without an owner (decision 848). */
export class LastOwnerError extends DomainError {
  readonly code = 'LAST_OWNER';
  readonly status = 409;
  readonly title = 'An organisation needs an owner, and you’re its only one';
}

export class ConfirmationMismatchError extends DomainError {
  readonly code = 'CONFIRMATION_MISMATCH';
  readonly status = 422;
  readonly title = 'Type your own email address to confirm';
}

/** Decision 670: a product line's routes answer only an organisation that offers it. */
export class LineNotOfferedError extends DomainError {
  readonly code = 'LINE_NOT_OFFERED';
  readonly status = 403;
  readonly title = 'Your organisation doesn’t offer this. Change what it offers in Settings';
}
