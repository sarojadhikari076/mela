import { DomainError } from '#core/errors/domain-error.js';

/** A key that opens nothing, a page its host closed, and a cancelled function: one answer. */
export class AbroadPageNotFoundError extends DomainError {
  readonly code = 'ABROAD_PAGE_NOT_FOUND';
  readonly status = 404;
  readonly title = 'This page isn’t open';
}

/** A page opens for an agreed function, and a QR image needs a page saved to belong to. */
export class AbroadPageClosedError extends DomainError {
  readonly code = 'ABROAD_PAGE_CLOSED';
  readonly status = 409;
  readonly title = 'The page from abroad opens once the function is confirmed';
}

export class BlessingLimitError extends DomainError {
  readonly code = 'BLESSING_LIMIT';
  readonly status = 422;
  readonly title = 'This page has all the blessings it can take';
}

export class BlessingNotFoundError extends DomainError {
  readonly code = 'BLESSING_NOT_FOUND';
  readonly status = 404;
  readonly title = 'There’s no such blessing on this page';
}

export class SagunQrNotUploadedError extends DomainError {
  readonly code = 'SAGUN_QR_NOT_UPLOADED';
  readonly status = 409;
  readonly title = 'Upload the image first';
}
