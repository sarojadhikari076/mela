import { z } from 'zod';

import { brandColorSchema } from './branding.js';
import { SUPPORTED_CURRENCIES } from './currency.js';
import { featureMapSchema } from './features.js';
import { orNull } from './nullable.js';
import { ORGANIZATION_OFFERS } from './offers.js';
import { ORGANIZATION_COUNTRY_CODES } from './org-countries.js';
import { pageQuerySchema, pageSchema, searchTextSchema } from './pagination.js';
import { phoneSchema } from './phone.js';
import { emailInput, singleLine } from './text.js';
import { timeZoneSchema } from './time-zones.js';

/** The organization roles from docs/03-product-requirements.md. */
export const ORGANIZATION_ROLES = [
  'owner',
  'admin',
  'event_manager',
  'finance',
  'door_staff',
  'seller',
] as const;

export const organizationRoleSchema = z.enum(ORGANIZATION_ROLES);

/** How every app names a role, in the dashboard and in team emails alike. */
export const ORGANIZATION_ROLE_LABELS: Record<(typeof ORGANIZATION_ROLES)[number], string> = {
  owner: 'Owner',
  admin: 'Admin',
  event_manager: 'Event manager',
  finance: 'Finance',
  door_staff: 'Door staff',
  seller: 'Seller',
};

/**
 * Doc 03: these roles work only the events they're assigned to. Everyone else sees every event.
 * Owners and admins assign event managers, and anyone who manages an event assigns door staff and
 * sellers, the outlets and agents of the box office (decision 457).
 */
export const EVENT_SCOPED_ROLES = ['event_manager', 'door_staff', 'seller'] as const;

export type EventScopedRole = (typeof EVENT_SCOPED_ROLES)[number];

export function isEventScoped(role: (typeof ORGANIZATION_ROLES)[number]): role is EventScopedRole {
  return (EVENT_SCOPED_ROLES as readonly string[]).includes(role);
}

export const ORGANIZATION_NAME_MAX_LENGTH = 100;
export const ORGANIZATION_SLUG_MIN_LENGTH = 3;
export const ORGANIZATION_SLUG_MAX_LENGTH = 60;

/**
 * What an organisation sells in (decision 433): every event it makes is created in it, and its
 * Stripe account opens in the country that pays out in it. Asked for rather than assumed, because
 * a Sydney samaj and a Kathmandu promoter are both one tap from pounds they never meant.
 */
const organizationCurrencySchema = z.enum(SUPPORTED_CURRENCIES, { error: 'Choose a currency' });

/** Tickets, a venue or both (decision 670). Left out, it is tickets, as it was before venues. */
export const organizationOffersSchema = z.enum(ORGANIZATION_OFFERS, {
  error: 'Choose what you run',
});

/** Where it is set up, which picks its currency and home zone (decision 763). */
export const organizationCountrySchema = z.enum(ORGANIZATION_COUNTRY_CODES, {
  error: 'Choose a country',
});

/**
 * The country sets the currency and home zone (decision 763). A currency sent without one, as
 * before countries, picks the country its home zone is in.
 */
export const createOrganizationSchema = z.object({
  name: singleLine(ORGANIZATION_NAME_MAX_LENGTH).min(1, 'Enter your organisation name'),
  slug: z
    .string()
    .min(ORGANIZATION_SLUG_MIN_LENGTH, `Use at least ${ORGANIZATION_SLUG_MIN_LENGTH} characters`)
    .max(ORGANIZATION_SLUG_MAX_LENGTH, `Use ${ORGANIZATION_SLUG_MAX_LENGTH} characters or fewer`)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens'),
  currency: organizationCurrencySchema.optional(),
  country: organizationCountrySchema.optional(),
  offers: organizationOffersSchema.default('TICKETS'),
});

/**
 * What an organisation's settings page may change. The slug is not here: it is an address, doc 05
 * reserves `/o/<slug>` for the organiser page, and an address that moves breaks every link to it.
 * Each field is optional, so one card can save without sending what another card holds, and each
 * change that lands is recorded on its own.
 */
export const organizationNameSchema = z.strictObject({
  name: createOrganizationSchema.shape.name,
});

export const updateOrganizationSchema = z
  .strictObject({
    name: organizationNameSchema.shape.name.optional(),
    brandColor: brandColorSchema.optional(),
    /** For the events made after. Each event made before keeps its own. */
    currency: organizationCurrencySchema.optional(),
    /** Which menus the dashboard shows. Tickets can't be dropped while an event is still to come. */
    offers: organizationOffersSchema.optional(),
    /** Sets nothing else by itself: the currency and zone are their own settings (decision 766). */
    country: organizationCountrySchema.optional(),
    timeZone: timeZoneSchema.optional(),
    /** How buyers and families reach the organiser. Empty takes it off. */
    supportEmail: z.literal('').or(emailInput()).optional(),
    supportPhone: z.literal('').or(phoneSchema).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'Change something');

export const organizationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  /** The colour this organiser's pages, dashboard and email are accented with. */
  brandColor: brandColorSchema,
  /** What a new event sells in. An event's own is on the event. */
  currency: organizationCurrencySchema,
  /** Tickets, a venue or both, which the dashboard's menus and setup follow (decision 670). */
  offers: organizationOffersSchema,
  country: organizationCountrySchema,
  /** Where its records that belong to no one event are read (decision 597). */
  timeZone: z.string(),
  supportEmail: z.string(),
  supportPhone: z.string(),
  /** The organiser terms it runs under; owners are asked again when it is not the current one. */
  termsVersion: orNull(z.string()),
});

/** An organization as seen by one of its members. */
export const membershipSchema = organizationSchema.extend({
  role: organizationRoleSchema,
  /** Set by Mela. The team can read and refund, and nothing sells. */
  suspension: z.object({ at: z.iso.datetime(), reason: z.string() }).nullable(),
  /** What Mela has switched on for it, so the dashboard and door app hide what is off (493). */
  features: featureMapSchema,
});

export const membershipListSchema = z.object({ items: z.array(membershipSchema) });

export const memberSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  name: z.string(),
  email: z.email(),
  role: organizationRoleSchema,
  joinedAt: z.iso.datetime(),
});

export const memberListSchema = pageSchema(memberSchema);

export const listMembersQuerySchema = pageQuerySchema.extend({
  /** Matches a name or an email. */
  q: searchTextSchema,
  role: organizationRoleSchema.optional(),
});

/** Ownership can't be given by invitation. Moving it is a separate, deliberate act. */
export const INVITABLE_ROLES = [
  'admin',
  'event_manager',
  'finance',
  'door_staff',
  'seller',
] as const;

export const invitableRoleSchema = z.enum(INVITABLE_ROLES);

export const INVITATION_STATES = ['PENDING', 'EXPIRED', 'REVOKED', 'ACCEPTED'] as const;

export const inviteMemberSchema = z.strictObject({
  email: emailInput(),
  role: invitableRoleSchema,
});

export const updateMemberRoleSchema = z.strictObject({ role: invitableRoleSchema });

export const invitationSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  role: invitableRoleSchema,
  invitedBy: z.string(),
  state: z.enum(INVITATION_STATES),
  expiresAt: z.iso.datetime(),
});

export const invitationListSchema = z.object({ items: z.array(invitationSchema) });

/** In a body, never a URL, so a token can't end up in an access log. */
export const invitationTokenSchema = z.strictObject({ token: z.string().min(1).max(200) });

export const invitationPreviewSchema = z.object({
  organizationName: z.string(),
  inviterName: z.string(),
  email: z.email(),
  role: invitableRoleSchema,
  state: z.enum(INVITATION_STATES),
});

/**
 * Every rate any country here charges: the UK's standard, reduced and zero, and Nepal's 13%
 * (decision 467). Which an organisation may choose is its country's, in `taxRulesFor`.
 */
export const VAT_RATES_BP = [2000, 1300, 500, 0] as const;

export type VatRateBp = (typeof VAT_RATES_BP)[number];

/** A GB number is 14 characters, and people type spaces in it. */
const VAT_NUMBER_MAX_LENGTH = 30;

const compact = (value: string) => value.toUpperCase().replace(/[\s.-]/g, '');

/**
 * What a country asks of an organisation's tax number and which VAT rates it may charge. The UK:
 * a VAT number, at 20%, 5% or 0%, where no number means not registered. Nepal: the PAN, which is
 * also the VAT number of a VAT-registered business, at 13% or, for a business with only a PAN,
 * 0%, and an invoice is issued under it either way (decision 467). The format only: nothing asks
 * HMRC or Nepal's tax office whether a number is real yet (doc 16).
 */
export type TaxRules = {
  country: 'UK' | 'NEPAL' | 'OTHER';
  ratesBp: readonly [VatRateBp, ...VatRateBp[]];
  pattern: RegExp;
  /** People paste these with spaces and dots, and UK numbers often without the country. */
  normalise: (value: string) => string;
  message: string;
};

const UK_TAX: TaxRules = {
  country: 'UK',
  ratesBp: [2000, 500, 0],
  pattern: /^(GB|XI)[0-9]{9}([0-9]{3})?$/,
  normalise: (value) => {
    const number = compact(value);

    return /^[0-9]/.test(number) ? `GB${number}` : number;
  },
  message: 'Enter a VAT number like GB123456789',
};

const NEPAL_TAX: TaxRules = {
  country: 'NEPAL',
  ratesBp: [1300, 0],
  pattern: /^[0-9]{9}$/,
  normalise: compact,
  message: 'Enter the nine digits of your PAN',
};

/**
 * Anywhere else Mela sells (decision 572): a tax number may be recorded, and nothing charged as
 * VAT through Mela until that country's rules are built, since US sales tax, Canada's GST and the
 * euro area's VAT each work differently.
 */
const OTHER_TAX: TaxRules = {
  country: 'OTHER',
  ratesBp: [0],
  pattern: /^[A-Z0-9]{4,30}$/,
  normalise: compact,
  message: 'Enter the tax number as your tax office writes it',
};

/** By the organisation's currency, which is its country until organisations have one. */
export function taxRulesFor(currency: string): TaxRules {
  if (currency === 'NPR') {
    return NEPAL_TAX;
  }

  return currency === 'GBP' || currency === 'AUD' ? UK_TAX : OTHER_TAX;
}

/** A UK VAT number, as the form for a pound organisation takes it. */
export const vatNumberSchema = z
  .string()
  .max(VAT_NUMBER_MAX_LENGTH, `Use ${String(VAT_NUMBER_MAX_LENGTH)} characters or fewer`)
  .overwrite(UK_TAX.normalise)
  .regex(UK_TAX.pattern, UK_TAX.message);

const onlyIfRegistered = {
  path: ['vatRateBp'],
  message: 'Only a VAT-registered organisation can charge VAT',
};

/**
 * As stored and sent: a number, or none, and a rate. No number means not registered, and then
 * nothing charged can include VAT. What a number must look like is the country's, which
 * `vatSettingsFor` checks once the organisation is known.
 */
export const vatSettingsSchema = z
  .strictObject({
    vatNumber: orNull(z.string().trim().min(1).max(VAT_NUMBER_MAX_LENGTH)),
    vatRateBp: z.literal(VAT_RATES_BP),
  })
  .refine(({ vatNumber, vatRateBp }) => vatNumber !== null || vatRateBp === 0, onlyIfRegistered);

/** The same, held to one country's rules: its number's format and its rates. */
export function vatSettingsFor(currency: string) {
  const rules = taxRulesFor(currency);

  return z
    .strictObject({
      vatNumber: orNull(
        z
          .string()
          .max(VAT_NUMBER_MAX_LENGTH, `Use ${String(VAT_NUMBER_MAX_LENGTH)} characters or fewer`)
          .overwrite(rules.normalise)
          .regex(rules.pattern, rules.message),
      ),
      vatRateBp: z.literal(rules.ratesBp),
    })
    .refine(({ vatNumber, vatRateBp }) => vatNumber !== null || vatRateBp === 0, onlyIfRegistered);
}

/** Nobody can hand out a role as powerful as their own, except an owner. */
export function canGrantRole(actor: OrganizationRole, role: InvitableRole): boolean {
  return actor === 'owner' || (actor === 'admin' && role !== 'admin');
}

/** Owners are never managed here, so an organization can't lose its last one. */
export function canManageMember(actor: OrganizationRole, target: OrganizationRole): boolean {
  if (target === 'owner') {
    return false;
  }

  return actor === 'owner' || (actor === 'admin' && target !== 'admin');
}

export type OrganizationRole = z.infer<typeof organizationRoleSchema>;
export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type OrganizationNameInput = z.infer<typeof organizationNameSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type Organization = z.infer<typeof organizationSchema>;
export type Membership = z.infer<typeof membershipSchema>;
export type MembershipList = z.infer<typeof membershipListSchema>;
export type Member = z.infer<typeof memberSchema>;
export type MemberList = z.infer<typeof memberListSchema>;
export type ListMembersQuery = z.infer<typeof listMembersQuerySchema>;
export type InvitableRole = z.infer<typeof invitableRoleSchema>;
export type InvitationState = (typeof INVITATION_STATES)[number];
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
export type InvitationView = z.infer<typeof invitationSchema>;
export type InvitationList = z.infer<typeof invitationListSchema>;
export type InvitationTokenInput = z.infer<typeof invitationTokenSchema>;
export type InvitationPreview = z.infer<typeof invitationPreviewSchema>;
export type VatSettings = z.infer<typeof vatSettingsSchema>;
