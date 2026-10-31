import { DomainError } from '../../../core/errors/domain-error.js';

export class HoldAlreadyActiveError extends DomainError {
  readonly code = 'HOLD_ALREADY_ACTIVE';
  readonly status = 409;
  readonly title = 'This checkout already holds these tickets';
}
