import { settingsPagesFor, type Membership, type SettingsPageId } from '@mela/contracts';
import type { IconName } from '@mela/native/ui/icon';
import type { Href } from 'expo-router';

/**
 * The organisation's settings pages Mela Business has so far (decision 1018), each with its icon and
 * route, in the dashboard's order. A page joins here once it's built, so Settings never offers a
 * row that goes nowhere.
 */
const BUILT = {
  general: { icon: 'settings', href: '/organisation-general' },
  plan: { icon: 'chart', href: '/organisation-plan' },
  team: { icon: 'team', href: '/team' },
} as const satisfies Partial<Record<SettingsPageId, { icon: IconName; href: Href }>>;

export type OrganisationPage = keyof typeof BUILT;

const isBuilt = (page: SettingsPageId): page is OrganisationPage => page in BUILT;

/** The pages this person sees for this organisation, by the dashboard's own rule. */
export function organisationPagesFor({ role, offers, currency }: Membership): OrganisationPage[] {
  return settingsPagesFor({ role, offers, currency }).filter(isBuilt);
}

export const organisationPageIcon = (page: OrganisationPage): IconName => BUILT[page].icon;

export const organisationPageHref = (page: OrganisationPage): Href => BUILT[page].href;
