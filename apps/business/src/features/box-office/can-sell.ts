import { roleCan, type Membership } from '@mela/contracts';

/**
 * Whether the account sells where it works (decision 457): a role that sells, where Mela has the
 * box office on, as the API would refuse otherwise (decision 498).
 */
export function canSell(membership: Membership | null): boolean {
  return (
    membership !== null &&
    roleCan(membership.role, 'write', 'BoxOffice') &&
    membership.features.boxOffice
  );
}
