import {
  includesLine,
  roleCan,
  settingsPagesFor,
  type Membership,
  type SettingsPageId,
} from '@mela/contracts';
import type { IconName } from '@mela/native/ui/icon';
import type { Href } from 'expo-router';

/**
 * The organisation's settings pages Mela Business has so far (decision 1018), each with its icon and
 * route, in the dashboard's order. A page joins here once it's built, so Settings never offers a
 * row that goes nowhere.
 */
const BUILT = {
  general: { icon: 'settings', href: '/organisation-general' },
  branding: { icon: 'palette', href: '/organisation-branding' },
  profile: { icon: 'profileCard', href: '/organisation-profile' },
  payments: { icon: 'card', href: '/organisation-payments' },
  tax: { icon: 'percent', href: '/organisation-tax' },
  plan: { icon: 'chart', href: '/organisation-plan' },
  team: { icon: 'team', href: '/team' },
  activity: { icon: 'clock', href: '/organisation-activity' },
} as const satisfies Partial<Record<SettingsPageId, { icon: IconName; href: Href }>>;

/**
 * The app's own pages after the shared ones: a venue's halls, shifts, price card and terms, the
 * dashboard's `/venue` rather than one of its settings pages (decision 1020).
 */
const APP_ONLY = {
  venue: { icon: 'hall', href: '/venue-setup' },
} as const satisfies Record<string, { icon: IconName; href: Href }>;

const PAGES = { ...BUILT, ...APP_ONLY };

export type OrganisationPage = keyof typeof PAGES;

const isBuilt = (page: SettingsPageId): page is keyof typeof BUILT => page in BUILT;

/**
 * The pages this person sees for this organisation: the shared ones by the dashboard's own rule,
 * then the venue's for an organisation that runs one, to anyone who may read its halls (671).
 */
export function organisationPagesFor({ role, offers, currency }: Membership): OrganisationPage[] {
  const shared: OrganisationPage[] = settingsPagesFor({ role, offers, currency }).filter(isBuilt);

  return includesLine(offers, 'venue') && roleCan(role, 'read', 'Hall')
    ? [...shared, 'venue']
    : shared;
}

export const organisationPageIcon = (page: OrganisationPage): IconName => PAGES[page].icon;

export const organisationPageHref = (page: OrganisationPage): Href => PAGES[page].href;
