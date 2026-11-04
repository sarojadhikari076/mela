import { DomainError } from '../../../core/errors/domain-error.js';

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
  readonly title = 'TicketPulse has suspended this organisation, so it can only read and refund';
}
