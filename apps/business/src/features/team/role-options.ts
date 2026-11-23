import {
  canGrantRole,
  INVITABLE_ROLES,
  type InvitableRole,
  type OrganizationOffers,
  type OrganizationRole,
} from '@mela/contracts';
import type { useTranslations } from 'use-intl';

import type { SelectOptionItem } from '../../shared/select-field';

type RoleWords = {
  team: ReturnType<typeof useTranslations<'team'>>;
  roles: ReturnType<typeof useTranslations<'roles'>>;
};

/**
 * Each role's hint, in the words of what the organisation runs (decision 671): at a venue an event
 * manager takes bookings and finance takes the money, while the roles stay the same.
 */
const HINTS = { TICKETS: 'roleHints', VENUE: 'venueRoleHints', BOTH: 'bothRoleHints' } as const;

/**
 * The roles this person may hand out, by the rule the API applies (`canGrantRole`), each named with
 * what it may do under it, as the dashboard lists them.
 */
export function roleOptions(
  actor: OrganizationRole,
  offers: OrganizationOffers,
  { team, roles }: RoleWords,
): (SelectOptionItem & { value: InvitableRole })[] {
  return INVITABLE_ROLES.filter((role) => canGrantRole(actor, role)).map((value) => ({
    value,
    label: roles(value),
    description: team(`${HINTS[offers]}.${value}`),
  }));
}
