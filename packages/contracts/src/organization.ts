import { z } from 'zod';

import { brandColorSchema } from './branding.js';
import { SUPPORTED_CURRENCIES } from './currency.js';
import { pageQuerySchema, pageSchema, searchTextSchema } from './pagination.js';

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

export const createOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter your organisation name')
    .max(ORGANIZATION_NAME_MAX_LENGTH, `Use ${ORGANIZATION_NAME_MAX_LENGTH} characters or fewer`),
  slug: z
    .string()
    .min(ORGANIZATION_SLUG_MIN_LENGTH, `Use at least ${ORGANIZATION_SLUG_MIN_LENGTH} characters`)
    .max(ORGANIZATION_SLUG_MAX_LENGTH, `Use ${ORGANIZATION_SLUG_MAX_LENGTH} characters or fewer`)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens'),
  currency: organizationCurrencySchema,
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
});

/** An organization as seen by one of its members. */
export const membershipSchema = organizationSchema.extend({
  role: organizationRoleSchema,
  /** Set by Mela. The team can read and refund, and nothing sells. */
  suspension: z.object({ at: z.iso.datetime(), reason: z.string() }).nullable(),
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
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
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

/** Standard, reduced and zero. Admission and most merchandise are standard rated in the UK. */
export const VAT_RATES_BP = [2000, 500, 0] as const;

const VAT_NUMBER_PATTERN = /^(GB|XI)[0-9]{9}([0-9]{3})?$/;

/** People paste these with spaces and often without the country, so both become one form. */
function normaliseVatNumber(value: string): string {
  const compact = value.toUpperCase().replace(/[\s.-]/g, '');

  return /^[0-9]/.test(compact) ? `GB${compact}` : compact;
}

/** The format only. Nothing asks HMRC whether the number is really registered yet (doc 16). */
export const vatNumberSchema = z
  .string()
  .overwrite(normaliseVatNumber)
  .regex(VAT_NUMBER_PATTERN, 'Enter a VAT number like GB123456789');

/** No number means not registered, and then nothing charged can include VAT. */
export const vatSettingsSchema = z
  .strictObject({
    vatNumber: vatNumberSchema.nullable(),
    vatRateBp: z.literal(VAT_RATES_BP),
  })
  .refine(({ vatNumber, vatRateBp }) => vatNumber !== null || vatRateBp === 0, {
    path: ['vatRateBp'],
    message: 'Only a VAT-registered organisation can charge VAT',
  });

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
