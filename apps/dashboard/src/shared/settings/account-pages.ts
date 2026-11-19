import type { Route } from 'next';

/**
 * The person's own settings, apart from any organisation's (decisions 598 and 844), as pages
 * under the same layout as organisation settings.
 */
export const ACCOUNT_PAGES = [
  'profile',
  'preferences',
  'notifications',
  'security',
  'organisations',
] as const;

export type AccountPageId = (typeof ACCOUNT_PAGES)[number];

export const ACCOUNT_HREFS: Record<AccountPageId, Route> = {
  profile: '/account',
  preferences: '/account/preferences',
  notifications: '/account/notifications',
  security: '/account/security',
  organisations: '/account/organisations',
};
