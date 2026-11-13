import { DomainError } from '#core/errors/domain-error.js';

/**
 * A staff view reads what support needs and no more (decision 588): not buyers' health answers,
 * which doc 09 keeps to the organiser, and not a whole export of anyone's data.
 */
export class StaffViewRestrictedError extends DomainError {
  readonly code = 'STAFF_VIEW_RESTRICTED';
  readonly status = 403;
  readonly title = 'This isn’t available while viewing an organisation as Mela staff';
}
