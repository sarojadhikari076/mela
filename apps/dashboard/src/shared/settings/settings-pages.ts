import {
  includesLine,
  roleCan,
  taxRulesFor,
  type OrganizationOffers,
  type OrganizationRole,
} from '@mela/contracts';
import type { Route } from 'next';

/**
 * Organisation settings as pages under one layout (decision 841): each has its own address, so a
 * link, an email or Stripe's return can open it, and reloading stays on it.
 */
export const SETTINGS_PAGES = [
  'general',
  'branding',
  'profile',
  'payments',
  'tax',
  'plan',
  'team',
  'activity',
] as const;

export type SettingsPageId = (typeof SETTINGS_PAGES)[number];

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

type SettingsFacts = { role: OrganizationRole; offers: OrganizationOffers; currency: string };

/**
 * The pages a member sees. A page is shown only to someone who can use it: a form to those who
 * can save it, and General to everyone, read-only where they can't. Payouts are ticketing's alone,
 * since a venue's families pay it directly (decision 663), and Tax only where Mela charges VAT
 * (decisions 467 and 572).
 */
export function settingsPagesFor({ role, offers, currency }: SettingsFacts): SettingsPageId[] {
  const canEdit = roleCan(role, 'write', 'Organization');

  return SETTINGS_PAGES.filter((page) => {
    switch (page) {
      case 'general':
      case 'plan':
        return true;
      case 'branding':
      case 'profile':
        return canEdit;
      case 'payments':
        return roleCan(role, 'read', 'PayoutAccount') && includesLine(offers, 'tickets');
      case 'tax':
        return roleCan(role, 'read', 'VatSettings') && taxRulesFor(currency).country !== 'OTHER';
      case 'team':
        return roleCan(role, 'write', 'Team');
      case 'activity':
        return roleCan(role, 'read', 'AuditEntry');
    }
  });
}

/** The page an old `/settings?tab=` link meant, so emails sent before 841 still open it. */
export const LEGACY_SETTINGS_TABS: Partial<Record<string, SettingsPageId>> = {
  general: 'general',
  profile: 'profile',
  payouts: 'payments',
  vat: 'tax',
  plan: 'plan',
};
