import { DomainError } from '#core/errors/domain-error.js';

/** Mela staff viewing an organisation can read everything and change nothing (decision 499). */
export class ReadOnlyViewError extends DomainError {
  readonly code = 'READ_ONLY_VIEW';
  readonly status = 403;
  readonly title = 'You are viewing this organisation as Mela staff, so nothing can be changed';
}
