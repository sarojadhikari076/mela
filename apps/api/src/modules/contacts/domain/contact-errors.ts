import { DomainError } from '#core/errors/domain-error.js';

/** One that doesn't exist, and another account's, alike (decision 1126). */
export class ContactNotFoundError extends DomainError {
  readonly code = 'CONTACT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'There’s no such contact';
}

/** More than a family keeps: a script, or a list to tidy. */
export class ContactLimitError extends DomainError {
  readonly code = 'CONTACT_LIMIT';
  readonly status = 422;
  readonly title = 'An account keeps two thousand contacts. Remove some first';
}

/** A family proof, from a Mela build in the field, has no account and so no contacts. */
export class ContactsNeedAnAccountError extends DomainError {
  readonly code = 'CONTACTS_NEED_AN_ACCOUNT';
  readonly status = 403;
  readonly title = 'Sign in to Mela to invite from your contacts';
}
