import {
  canGrantRole,
  INVITABLE_ROLES,
  type OrganizationOffers,
  type OrganizationRole,
} from '@mela/contracts';
import type { useTranslations } from 'next-intl';

/** The words `roleOptions` needs, from `useTranslations`, which type like `getTranslations`. */
export type RoleWords = {
  team: ReturnType<typeof useTranslations<'team'>>;
  roles: ReturnType<typeof useTranslations<'roles'>>;
};

/**
 * Each role's hint, in the words of what the organisation offers (decision 671): at a venue an
 * event manager takes bookings and finance takes the money, while the roles stay the same six.
 */
const HINTS = { TICKETS: 'roleHints', VENUE: 'venueRoleHints', BOTH: 'bothRoleHints' } as const;

/** Only what this person may hand out, using the same rule the API applies. */
export function roleOptions(
  actor: OrganizationRole,
  { team, roles }: RoleWords,
  offers: OrganizationOffers,
) {
  return INVITABLE_ROLES.filter((role) => canGrantRole(actor, role)).map((value) => ({
    value,
    label: team('roleOption', { role: roles(value), hint: team(`${HINTS[offers]}.${value}`) }),
  }));
}
