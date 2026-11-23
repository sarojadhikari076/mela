import { DomainError } from '#core/errors/domain-error.js';

/**
 * A buyer account closed by its owner can't be one an organisation runs on (decision 1048): Mela
 * Business and the dashboard delete those, once what it alone owns is handed over (decision 767).
 */
export class AccountOnTeamError extends DomainError {
  readonly code = 'ACCOUNT_ON_A_TEAM';
  readonly status = 409;
  readonly title =
    'This account is on an organiser’s team, so delete it from Mela Business or the dashboard';
}
