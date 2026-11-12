import { z } from 'zod';

import { TWO_FACTOR_ROLES } from './auth.js';
import { LANGUAGES } from './languages.js';
import { membershipSchema, type OrganizationRole } from './organization.js';

export const currentUserSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  activeOrganizationId: z.uuid().nullable(),
  /** Has a password, so linking Google or Apple and setting up 2FA ask for it. */
  hasPassword: z.boolean(),
  /** `enforced` is off only on machines that set TWO_FACTOR_REQUIRED=off, such as local ones. */
  twoFactor: z.object({ enabled: z.boolean(), enforced: z.boolean() }),
  /** Mela staff, who can open the platform console. Null for everyone else. */
  platformRole: z.enum(['ADMIN', 'SUPPORT']).nullable(),
  /** The language they read the dashboard in, chosen in the account menu (decision 442). */
  language: z.enum(LANGUAGES),
  /**
   * Every organisation the person belongs to, with their role. Here rather than a second call,
   * because each dashboard page needs both (decision 286).
   */
  memberships: z.array(membershipSchema),
  /**
   * Mela staff looking at an organisation's dashboard, read only, until `expiresAt` (decision
   * 499). The membership is how the dashboard shows it: everything readable, nothing changeable.
   */
  viewing: z.object({ membership: membershipSchema, expiresAt: z.iso.datetime() }).nullable(),
});

export type CurrentUser = z.infer<typeof currentUserSchema>;

/** What someone may change about their own account from the dashboard. */
export const updateMeSchema = z.strictObject({ language: z.enum(LANGUAGES) });

export type UpdateMe = z.infer<typeof updateMeSchema>;

/**
 * Whether this person must set up 2FA before working in an organisation where they hold `role`.
 * Google and Apple sign-ins aren't challenged, because the provider checks who it is, so an
 * account with no password has nothing to protect here. The API and dashboard both ask this.
 */
export function needsTwoFactor(
  { hasPassword, twoFactor }: Pick<CurrentUser, 'hasPassword' | 'twoFactor'>,
  role: OrganizationRole,
): boolean {
  return (
    twoFactor.enforced &&
    !twoFactor.enabled &&
    hasPassword &&
    TWO_FACTOR_ROLES.some((needed) => needed === role)
  );
}
