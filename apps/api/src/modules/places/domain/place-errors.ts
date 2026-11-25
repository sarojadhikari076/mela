import { DomainError } from '#core/errors/domain-error.js';

/** A local level that isn't on MoFAGA's list, or a ward it doesn't have. */
export class PlaceNotFoundError extends DomainError {
  readonly code = 'PLACE_NOT_FOUND';
  readonly status = 422;
  readonly title = 'Choose a local level and ward from the list';
}
