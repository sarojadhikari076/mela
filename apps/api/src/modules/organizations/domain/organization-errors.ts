import { DomainError } from '../../../core/errors/domain-error.js';

export class OrganizationNotFoundError extends DomainError {
  readonly code = 'ORGANIZATION_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Organisation not found';
}

export class OrganizationSlugTakenError extends DomainError {
  readonly code = 'ORGANIZATION_SLUG_TAKEN';
  readonly status = 409;
  readonly title = 'That web address is already taken';
}
