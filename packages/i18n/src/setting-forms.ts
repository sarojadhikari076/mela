import {
  FEATURES,
  LIMIT_KEYS,
  LIMIT_LABELS,
  ORGANIZATION_LIMITS,
  ORGANIZATIONS_PER_ACCOUNT,
  PLATFORM_SETTINGS,
  appVersionSchema,
  SUPPORTED_CURRENCIES,
  type PlatformSettingKey,
} from '@mela/contracts';
import { formatAmount, parseAmount } from '@mela/pricing';

import { parsePercent } from './fee-terms.js';

/** One input in a setting's editor. Every value is typed as text and parsed on the way out. */
export type SettingField = { id: string; label: string; hint: string; isOptional: boolean };

export type SettingForm = {
  fields: SettingField[];
  /** The stored value as the fields show it. */
  toText: (value: unknown) => Record<string, string>;
  /** The fields as a value, or the first field that doesn't parse and why. */
  fromText: (text: Record<string, string>) => { value: unknown } | { field: string; error: string };
};

type Parser = (text: string) => number | null;

const wholeNumber =
  (max: number): Parser =>
  (text) => {
    const value = Number(text.trim());

    return text.trim() !== '' && Number.isInteger(value) && value >= 0 && value <= max
      ? value
      : null;
  };

const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};

const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Each feature as staff switch it, on the console's settings and an organisation's terms. */
export const FEATURE_LABELS: Record<(typeof FEATURES)[number], string> = {
  sms: 'Tickets by SMS',
  boxOffice: 'Box office',
  stripe: 'Stripe payments',
  khalti: 'Khalti payments',
  esewa: 'eSewa payments',
  discovery: 'Listing on Mela',
  guestLists: 'Guest lists',
  attendeeReports: 'Attendee reports',
};

/** A single number, such as a hold in days. */
function single(
  label: string,
  hint: string,
  parse: Parser,
  show: (value: number) => string = String,
): SettingForm {
  return {
    fields: [{ id: 'value', label, hint, isOptional: false }],
    toText: (value) => ({ value: typeof value === 'number' ? show(value) : '' }),
    fromText: ({ value = '' }) => {
      const parsed = parse(value);

      return parsed === null ? { field: 'value', error: hint } : { value: parsed };
    },
  };
}

/** The oldest version of each app the API still serves, as the stores number them. */
function appVersions(): SettingForm {
  const apps = [
    { id: 'business', label: 'Mela Business' },
    { id: 'mobile', label: 'Mela' },
  ] as const;
  const hint = 'Three numbers, such as 1.4.0. 0.0.0 turns no one away';

  return {
    fields: apps.map(({ id, label }) => ({ id, label, hint, isOptional: false })),
    toText: (value) =>
      Object.fromEntries(
        apps.map(({ id }) => {
          const version = asRecord(value)[id];

          return [id, typeof version === 'string' ? version : ''];
        }),
      ),
    fromText: (text) => {
      const value: Record<string, string> = {};

      for (const { id } of apps) {
        const version = (text[id] ?? '').trim();

        if (!appVersionSchema.safeParse(version).success) {
          return { field: id, error: hint };
        }

        value[id] = version;
      }

      return { value };
    },
  };
}

/** A whole set of limits, each from 0 to its ceiling in code. */
function limits(): SettingForm {
  return {
    fields: LIMIT_KEYS.map((key) => ({
      id: key,
      label: capitalised(LIMIT_LABELS[key]),
      hint: `0 to ${String(ORGANIZATION_LIMITS[key].ceiling)}`,
      isOptional: false,
    })),
    toText: (value) =>
      Object.fromEntries(
        LIMIT_KEYS.map((key) => {
          const limit = asRecord(value)[key];

          return [key, typeof limit === 'number' ? String(limit) : ''];
        }),
      ),
    fromText: (text) => {
      const value: Record<string, number> = {};

      for (const key of LIMIT_KEYS) {
        const parsed = wholeNumber(ORGANIZATION_LIMITS[key].ceiling)(text[key] ?? '');

        if (parsed === null) {
          return { field: key, error: `0 to ${String(ORGANIZATION_LIMITS[key].ceiling)}` };
        }

        value[key] = parsed;
      }

      return { value };
    },
  };
}

/** Each switch on or off. A switch left as the default is stored as it reads, so it is explicit. */
function features(): SettingForm {
  return {
    fields: FEATURES.map((feature) => ({
      id: feature,
      label: FEATURE_LABELS[feature],
      hint: 'on or off',
      isOptional: false,
    })),
    toText: (value) =>
      Object.fromEntries(
        FEATURES.map((feature) => [feature, asRecord(value)[feature] === false ? 'off' : 'on']),
      ),
    fromText: (text) => ({
      value: Object.fromEntries(FEATURES.map((feature) => [feature, text[feature] !== 'off'])),
    }),
  };
}

type Part = { suffix: string; label: string; parse: Parser; show: (minor: number) => string };

/**
 * Per currency, a few amounts that go together. A currency left empty keeps the code's default,
 * so only what staff set is stored.
 */
function perCurrency(parts: readonly Part[]): SettingForm {
  const id = (currency: string, suffix: string) => `${currency}.${suffix}`;

  return {
    fields: SUPPORTED_CURRENCIES.flatMap((currency) =>
      parts.map(({ suffix, label }) => ({
        id: id(currency, suffix),
        label: `${currency} ${label}`,
        hint: 'Empty keeps the default',
        isOptional: true,
      })),
    ),
    toText: (value) =>
      Object.fromEntries(
        SUPPORTED_CURRENCIES.flatMap((currency) => {
          const stored = asRecord(asRecord(value)[currency]);

          return parts.map(({ suffix, show }) => {
            const amount = stored[suffix];

            return [id(currency, suffix), typeof amount === 'number' ? show(amount) : ''];
          });
        }),
      ),
    fromText: (text) => {
      const value: Record<string, Record<string, number>> = {};

      for (const currency of SUPPORTED_CURRENCIES) {
        const texts = parts.map(({ suffix }) => (text[id(currency, suffix)] ?? '').trim());

        if (texts.every((part) => part === '')) {
          continue;
        }

        const entry: Record<string, number> = {};

        for (const { suffix, parse } of parts) {
          const parsed = parse(text[id(currency, suffix)] ?? '');

          if (parsed === null) {
            return { field: id(currency, suffix), error: 'Fill in all of this currency, or none' };
          }

          entry[suffix] = parsed;
        }

        value[currency] = entry;
      }

      return { value };
    },
  };
}

const showPercent = (basisPoints: number) => String(basisPoints / 100);

/** How each setting is edited (decision 500's Settings page). */
export const SETTING_FORMS: Record<PlatformSettingKey, () => SettingForm> = {
  'fees.schedules': () =>
    perCurrency([
      { suffix: 'percentBp', label: 'percent', parse: parsePercent, show: showPercent },
      { suffix: 'fixedMinor', label: 'plus', parse: parseAmount, show: formatAmount },
      { suffix: 'capMinor', label: 'at most', parse: parseAmount, show: formatAmount },
    ]),
  'fees.sms': () =>
    perCurrency([
      { suffix: 'home', label: 'at home', parse: parseAmount, show: formatAmount },
      { suffix: 'abroad', label: 'abroad', parse: parseAmount, show: formatAmount },
    ]),
  'limits.new': limits,
  'limits.standard': limits,
  'limits.organizationsPerAccount': () =>
    single(
      'Organisations on one account',
      `1 to ${String(ORGANIZATIONS_PER_ACCOUNT.ceiling)}`,
      (text) => {
        const parsed = wholeNumber(ORGANIZATIONS_PER_ACCOUNT.ceiling)(text);

        return parsed === 0 ? null : parsed;
      },
    ),
  features,
  'payouts.holdDaysNew': () => single('Days after the event ends', '0 to 90', wholeNumber(90)),
  'payouts.holdDaysStandard': () => single('Days after payment', '0 to 90', wholeNumber(90)),
  'apps.minimumVersions': appVersions,
  'tax.entertainmentRateBp': () =>
    single('Rate in percent', 'A percentage such as 5', parsePercent, showPercent),
};

/** Whether a stored value is still the default, which the page says beside it. */
export function isDefault(key: PlatformSettingKey, value: unknown): boolean {
  return JSON.stringify(value) === JSON.stringify(PLATFORM_SETTINGS[key].default);
}

/**
 * The console's settings in groups, in the order staff look for them (decision 500): the
 * dashboard's tabs and Mela Business's sections (decision 1032).
 */
export type SettingGroupId = 'fees' | 'sms' | 'limits' | 'features' | 'holds' | 'tax' | 'apps';

export type SettingGroup = {
  id: SettingGroupId;
  title: string;
  /** Under the group, where something about it is set elsewhere. */
  note?: string;
  keys: readonly { key: PlatformSettingKey; title: string }[];
};

export const SETTING_GROUPS: readonly SettingGroup[] = [
  {
    id: 'fees',
    title: 'Fees',
    keys: [{ key: 'fees.schedules', title: 'Mela’s fee in each currency' }],
  },
  {
    id: 'sms',
    title: 'SMS prices',
    keys: [{ key: 'fees.sms', title: 'What a buyer pays for SMS' }],
  },
  {
    id: 'limits',
    title: 'Limits',
    keys: [
      { key: 'limits.new', title: 'Limits for new organisers' },
      { key: 'limits.standard', title: 'Limits for everyone else' },
      { key: 'limits.organizationsPerAccount', title: 'Organisations on one account' },
    ],
  },
  {
    id: 'features',
    title: 'Features',
    keys: [{ key: 'features', title: 'Switched on for everyone' }],
  },
  {
    id: 'holds',
    title: 'Holds and advances',
    note: 'An advance limit is set for each organisation on its own page.',
    keys: [
      { key: 'payouts.holdDaysNew', title: 'Hold for new organisers' },
      { key: 'payouts.holdDaysStandard', title: 'Hold for everyone else' },
    ],
  },
  {
    id: 'tax',
    title: 'Tax',
    keys: [{ key: 'tax.entertainmentRateBp', title: 'Entertainment tax' }],
  },
  {
    id: 'apps',
    title: 'Apps',
    note: 'An app older than its minimum asks to be updated and does nothing else.',
    keys: [{ key: 'apps.minimumVersions', title: 'Oldest version still served' }],
  },
];

/** What a setting holds, as its own fields name it, leaving out any field left empty. */
export function heldValues(
  key: PlatformSettingKey,
  value: unknown,
): { label: string; value: string }[] {
  const form = SETTING_FORMS[key]();
  const text = form.toText(value);

  return form.fields
    .filter(({ id }) => (text[id] ?? '') !== '')
    .map(({ id, label }) => ({ label, value: text[id] ?? '' }));
}
