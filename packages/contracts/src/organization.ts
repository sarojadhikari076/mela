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

export type OrganizationRole = z.infer<typeof organizationRoleSchema>;
export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type Organization = z.infer<typeof organizationSchema>;
export type Membership = z.infer<typeof membershipSchema>;
export type MembershipList = z.infer<typeof membershipListSchema>;
export type Member = z.infer<typeof memberSchema>;
export type MemberList = z.infer<typeof memberListSchema>;
