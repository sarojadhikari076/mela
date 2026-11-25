import { DomainError } from '../errors/domain-error.js';

/** No proof, a forged or edited one, or one past its seven days: prove the number again. */
export class FamilySessionNotValidError extends DomainError {
  readonly code = 'FAMILY_SESSION_NOT_VALID';
  readonly status = 401;
  readonly title = 'Prove your number again to open this page';
}
