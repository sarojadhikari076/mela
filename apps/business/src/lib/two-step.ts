import {
  needsPlatformTwoFactor,
  needsTwoFactor,
  TWO_FACTOR_ROLES,
  type CurrentUser,
} from '@mela/contracts';

type Person = Pick<CurrentUser, 'twoFactor' | 'memberships' | 'platformRole'>;

/**
 * Whether a role of the person's, or Mela's staff role, is one that needs two-step (decision 596):
 * so turning it off is asked about, and why. Enforced off only on machines that say so.
 */
export function hasRoleNeedingTwoStep({ twoFactor, memberships, platformRole }: Person): boolean {
  return (
    twoFactor.enforced &&
    (platformRole !== null ||
      memberships.some(({ role }) => TWO_FACTOR_ROLES.some((needed) => needed === role)))
  );
}

/**
 * Whether this session must pass the authenticator app now, before the work its roles do (ADR
 * 0015): a code made it, and an organisation's role, or Mela's staff role, is one that needs it.
 * With an authenticator set up the app asks for its code at once; without one, it waits for the
 * API's refusal, so a new organiser reaches a draft before they are asked to set one up.
 */
export function mustPassTwoStepNow(user: Person): boolean {
  return (
    user.twoFactor.enabled &&
    (user.memberships.some(({ role }) => needsTwoFactor(user, role)) ||
      (user.platformRole !== null && needsPlatformTwoFactor(user)))
  );
}
