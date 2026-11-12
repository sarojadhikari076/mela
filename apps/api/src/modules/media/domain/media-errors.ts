import { DomainError } from '#core/errors/domain-error.js';

export class ImageNotFoundError extends DomainError {
  readonly code = 'IMAGE_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Image not found';
}

export class ImageNotUploadedError extends DomainError {
  readonly code = 'IMAGE_NOT_UPLOADED';
  readonly status = 409;
  readonly title = 'That image hasn’t finished uploading';
}

export class InvalidImageError extends DomainError {
  readonly code = 'INVALID_IMAGE';
  readonly status = 422;
  readonly title = 'That file isn’t a JPEG, PNG or WebP image we can use';
}

export class ImageNotUsableError extends DomainError {
  readonly code = 'IMAGE_NOT_USABLE';
  readonly status = 422;
  readonly title = 'That image can’t be used here';
}
