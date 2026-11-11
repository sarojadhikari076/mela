import { canGrantRole, INVITABLE_ROLES, type OrganizationRole } from '@mela/contracts';
import type { useTranslations } from 'next-intl';

/** The words `roleOptions` needs, from `useTranslations`, which type like `getTranslations`. */
export type RoleWords = {
  team: ReturnType<typeof useTranslations<'team'>>;
  roles: ReturnType<typeof useTranslations<'roles'>>;
};

/** Only what this person may hand out, using the same rule the API applies. */
export function roleOptions(actor: OrganizationRole, { team, roles }: RoleWords) {
  return INVITABLE_ROLES.filter((role) => canGrantRole(actor, role)).map((value) => ({
    value,
    label: team('roleOption', { role: roles(value), hint: team(`roleHints.${value}`) }),
  }));
}
