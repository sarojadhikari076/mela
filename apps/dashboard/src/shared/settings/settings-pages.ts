import type { SettingsPageId } from '@mela/contracts';
import type { Route } from 'next';

/** Each settings page's address in the dashboard (decision 841). */
export const SETTINGS_HREFS: Record<SettingsPageId, Route> = {
  general: '/settings',
  branding: '/settings/branding',
  profile: '/settings/profile',
  payments: '/settings/payments',
  tax: '/settings/tax',
  plan: '/settings/plan',
  team: '/settings/team',
  activity: '/settings/activity',
};

/** The page an old `/settings?tab=` link meant, so emails sent before 841 still open it. */
export const LEGACY_SETTINGS_TABS: Partial<Record<string, SettingsPageId>> = {
  general: 'general',
  profile: 'profile',
  payouts: 'payments',
  vat: 'tax',
  plan: 'plan',
};
