import {
  brandColor,
  includesLine,
  type AuditAction,
  type BrandColorId,
  type CurrencyCode,
  type OrganizationOffers,
  type UpdateOrganizationInput,
} from '@mela/contracts';

/** The settings a change is compared against: the organisation as it was, and as it is after. */
export type OrganizationSettings = {
  name: string;
  brandColor: BrandColorId;
  currency: CurrencyCode;
  offers: OrganizationOffers;
  country: string;
  timeZone: string;
  supportEmail: string;
  supportPhone: string;
};

type SettingField = keyof OrganizationSettings;

export type SettingChange = {
  action: AuditAction;
  before: Record<string, string>;
  after: Record<string, string>;
};

/** How each setting is recorded: by a person reading the log, so a colour by its name. */
const RECORDED: readonly [SettingField, AuditAction, (settings: OrganizationSettings) => string][] =
  [
    ['name', 'ORGANIZATION_RENAMED', ({ name }) => name],
    [
      'brandColor',
      'ORGANIZATION_BRAND_CHANGED',
      (settings) => brandColor(settings.brandColor).label,
    ],
    ['currency', 'ORGANIZATION_CURRENCY_CHANGED', ({ currency }) => currency],
    ['offers', 'ORGANIZATION_OFFERS_CHANGED', ({ offers }) => offers],
    ['country', 'ORGANIZATION_COUNTRY_CHANGED', ({ country }) => country],
    ['timeZone', 'ORGANIZATION_TIME_ZONE_CHANGED', ({ timeZone }) => timeZone],
    ['supportEmail', 'ORGANIZATION_CONTACT_CHANGED', ({ supportEmail }) => supportEmail || '—'],
    ['supportPhone', 'ORGANIZATION_CONTACT_CHANGED', ({ supportPhone }) => supportPhone || '—'],
  ];

/**
 * One audit entry for each setting the change moved. Saving a field at the value it already had is
 * not a change, so it records nothing; the slug is never here, because it never changes.
 */
export function settingChanges(
  changes: UpdateOrganizationInput,
  before: OrganizationSettings,
  after: OrganizationSettings,
): SettingChange[] {
  return RECORDED.filter(
    ([field]) => changes[field] !== undefined && changes[field] !== before[field],
  ).map(([field, action, recorded]) => ({
    action,
    before: { [field]: recorded(before) },
    after: { [field]: recorded(after) },
  }));
}

/**
 * Decision 670: switching tickets off is the one change that needs to know about events, because
 * an event still to come would lose its menus while buyers can still buy.
 */
export function dropsTickets(changes: UpdateOrganizationInput, before: OrganizationSettings) {
  return (
    changes.offers !== undefined &&
    includesLine(before.offers, 'tickets') &&
    !includesLine(changes.offers, 'tickets')
  );
}
