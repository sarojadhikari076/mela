import { z } from 'zod';

/** The organization roles from docs/03-product-requirements.md. */
export const ORGANIZATION_ROLES = [
  'owner',
  'admin',
  'event_manager',
  'finance',
  'door_staff',
] as const;

export const organizationRoleSchema = z.enum(ORGANIZATION_ROLES);

export const ORGANIZATION_NAME_MAX_LENGTH = 100;
export const ORGANIZATION_SLUG_MIN_LENGTH = 3;
export const ORGANIZATION_SLUG_MAX_LENGTH = 60;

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
});

export const organizationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
});

/** An organization as seen by one of its members. */
export const membershipSchema = organizationSchema.extend({ role: organizationRoleSchema });

export const membershipListSchema = z.object({ items: z.array(membershipSchema) });

export const memberSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  name: z.string(),
  email: z.email(),
  role: organizationRoleSchema,
  joinedAt: z.iso.datetime(),
});

export const memberListSchema = z.object({ items: z.array(memberSchema) });

/** Ownership can't be given by invitation. Moving it is a separate, deliberate act. */
export const INVITABLE_ROLES = ['admin', 'event_manager', 'finance', 'door_staff'] as const;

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
export type Organization = z.infer<typeof organizationSchema>;
export type Membership = z.infer<typeof membershipSchema>;
export type MembershipList = z.infer<typeof membershipListSchema>;
export type Member = z.infer<typeof memberSchema>;
export type MemberList = z.infer<typeof memberListSchema>;
export type InvitableRole = z.infer<typeof invitableRoleSchema>;
export type InvitationState = (typeof INVITATION_STATES)[number];
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
export type InvitationView = z.infer<typeof invitationSchema>;
export type InvitationList = z.infer<typeof invitationListSchema>;
export type InvitationTokenInput = z.infer<typeof invitationTokenSchema>;
export type InvitationPreview = z.infer<typeof invitationPreviewSchema>;
