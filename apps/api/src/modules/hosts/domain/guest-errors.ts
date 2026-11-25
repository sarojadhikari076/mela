import { DomainError } from '#core/errors/domain-error.js';

/** A delegate asking for something the host hasn't given them, such as the guests (P2b). */
export class FamilyNotAllowedError extends DomainError {
  readonly code = 'FAMILY_NOT_ALLOWED';
  readonly status = 403;
  readonly title = 'The host hasn’t shared this with you';
}

/** A household that isn't this booking's, or was removed. */
export class HouseholdNotFoundError extends DomainError {
  readonly code = 'HOUSEHOLD_NOT_FOUND';
  readonly status = 404;
  readonly title = 'There’s no such household on this booking';
}

export class HouseholdLimitError extends DomainError {
  readonly code = 'HOUSEHOLD_LIMIT';
  readonly status = 422;
  readonly title = 'A booking can invite 600 households at most';
}

/** Lowering who is invited below what the household already said is coming. */
export class InvitedBelowAnswerError extends DomainError {
  readonly code = 'INVITED_BELOW_ANSWER';
  readonly status = 409;
  readonly title = 'More of them said they are coming than that';
}

export class HouseholdNoPhoneError extends DomainError {
  readonly code = 'HOUSEHOLD_NO_PHONE';
  readonly status = 409;
  readonly title = 'Add their mobile to text them, or send the link yourself';
}

/** Mela texts households only on a venue's plan; a function no venue booked shares its links. */
export class GuestsNotTextedError extends DomainError {
  readonly code = 'GUESTS_NOT_TEXTED';
  readonly status = 409;
  readonly title =
    'Send the link from your phone: Mela texts invitations only for a palace booking';
}

/** One answer for a wrong key, a household that doesn't exist and one that was removed. */
export class InvitationNotFoundError extends DomainError {
  readonly code = 'INVITATION_NOT_FOUND';
  readonly status = 404;
  readonly title = 'This invitation link doesn’t work';
}

/** Past the guarantee deadline, or the booking no longer stands (decision 706's rule). */
export class RsvpClosedError extends DomainError {
  readonly code = 'RSVP_CLOSED';
  readonly status = 409;
  readonly title = 'Answers have closed. Tell the family directly';
}

export class RsvpAboveInvitedError extends DomainError {
  readonly code = 'RSVP_ABOVE_INVITED';
  readonly status = 422;
  readonly title = 'That is more people than the invitation is for';
}

/** The gateway refused the number, or nothing reached it. The link can still be shared by hand. */
export class InviteNotTextedError extends DomainError {
  readonly code = 'INVITE_NOT_TEXTED';
  readonly status = 422;
  readonly title = 'The text didn’t go. Share the link another way';
}

/** The venue's own route, for a booking it doesn't have: as `bookings` answers it. */
export class VenueBookingNotFoundError extends DomainError {
  readonly code = 'BOOKING_NOT_FOUND';
  readonly status = 404;
  readonly title = 'There’s no such booking at this venue';
}
