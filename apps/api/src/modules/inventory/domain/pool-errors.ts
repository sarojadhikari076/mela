import { DomainError } from '../../../core/errors/domain-error.js';

export class PoolNotFoundError extends DomainError {
  readonly code = 'POOL_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Capacity pool not found';
}

export class PoolEditConflictError extends DomainError {
  readonly code = 'POOL_EDIT_CONFLICT';
  readonly status = 409;
  readonly title = 'This capacity pool has changed since you opened it';
}

export class PoolCapacityTooLowError extends DomainError {
  readonly code = 'POOL_CAPACITY_TOO_LOW';
  readonly status = 409;
  readonly title = 'Capacity can’t go below what is already sold or held';
}

export class InsufficientCapacityError extends DomainError {
  readonly code = 'INSUFFICIENT_CAPACITY';
  readonly status = 409;
  readonly title = 'Not enough tickets left';
}

export class PoolNotInEventError extends DomainError {
  readonly code = 'POOL_NOT_IN_EVENT';
  readonly status = 422;
  readonly title = 'That capacity pool isn’t part of this event';
}
