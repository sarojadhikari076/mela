import { roleCan } from './ability.js';
import { includesLine, type OrganizationOffers } from './offers.js';
import { taxRulesFor, type OrganizationRole } from './organization.js';

/**
 * Organisation settings, one page each (decision 841): the dashboard's pages under one layout, and
 * Mela Business's rows under Settings (decision 1018), both from this one list and rule.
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
