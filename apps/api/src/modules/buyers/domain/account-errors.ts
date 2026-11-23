import { DomainError } from '#core/errors/domain-error.js';

/**
 * The code that closes an account goes to what it signs in with, once proved. One that has proved
 * neither its address nor a mobile has nowhere to send it, and nothing yet to erase.
 */
export class AccountNotProvedError extends DomainError {
  readonly code = 'ACCOUNT_NOT_PROVED';
  readonly status = 409;
  readonly title = 'Prove the address or mobile this account signs in with first';
}
