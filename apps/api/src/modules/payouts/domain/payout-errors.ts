import type { OrganizerCheckMissing } from '@mela/contracts';

import { DomainError } from '#core/errors/domain-error.js';

/** Someone else saved the check since this form was filled in. */
export class OrganizerCheckEditConflictError extends DomainError {
  readonly code = 'ORGANIZER_CHECK_EDIT_CONFLICT';
  readonly status = 409;
  readonly title = 'Someone else changed these details. Reload to see them';
}

/** A refused check is final for its owner (decision 464); support can look at it again. */
export class CheckNotEditableError extends DomainError {
  readonly code = 'ORGANIZER_CHECK_REFUSED';
  readonly status = 409;
  readonly title = 'Mela refused this check, so it can no longer be changed. Contact support';
}

/** `meta.missing` names each field and document still to do. */
export class CheckNotSubmittableError extends DomainError {
  readonly code = 'ORGANIZER_CHECK_INCOMPLETE';
  readonly status = 422;
  readonly title = 'Fill in everything and add every document before sending this';

  constructor(missing: readonly OrganizerCheckMissing[]) {
    super(undefined, { missing });
  }
}

export class CheckNotDecidableError extends DomainError {
  readonly code = 'ORGANIZER_CHECK_NOT_WAITING';
  readonly status = 409;
  readonly title = 'Only a check waiting for review can be decided';
}

export class OrganizerCheckNotFoundError extends DomainError {
  readonly code = 'ORGANIZER_CHECK_NOT_FOUND';
  readonly status = 404;
  readonly title = 'That organisation has no check';
}

export class DocumentNotFoundError extends DomainError {
  readonly code = 'DOCUMENT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'That document was not found';
}

/** Storage holds no file of the size that was signed for, so nothing was really uploaded. */
export class DocumentNotUploadedError extends DomainError {
  readonly code = 'DOCUMENT_NOT_UPLOADED';
  readonly status = 409;
  readonly title = 'The file did not finish uploading. Try again';
}

/** Only a checked organiser is paid out (decision 464), so nothing can be asked for before. */
export class PayoutNotAllowedError extends DomainError {
  readonly code = 'PAYOUT_NOT_ALLOWED';
  readonly status = 409;
  readonly title = 'Mela pays out only once it has approved your identity and bank account';
}

/** `meta.maximumMinor` is the most that could be asked for now. */
export class PayoutTooLargeError extends DomainError {
  readonly code = 'PAYOUT_TOO_LARGE';
  readonly status = 422;
  readonly title = 'That is more than is available to pay out';

  constructor(maximumMinor: bigint) {
    super(undefined, { maximumMinor: Number(maximumMinor) });
  }
}

export class PayoutNotMovableError extends DomainError {
  readonly code = 'PAYOUT_NOT_MOVABLE';
  readonly status = 409;
  readonly title = 'That payout has already moved on';

  constructor(from: string, to: string) {
    super(`A payout that is ${from} can't become ${to}.`);
  }
}

export class PayoutNotFoundError extends DomainError {
  readonly code = 'PAYOUT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'That payout was not found';
}
