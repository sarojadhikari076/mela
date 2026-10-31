import { applyDecorators, SetMetadata } from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { ORGANIZATION_ROLES, type OrganizationRole } from '@ticketpulse/contracts';

export const POLICY_KEY = 'ticketpulse:policy';

export type Policy =
  | { kind: 'public' }
  | { kind: 'authenticated' }
  | { kind: 'organization'; roles: readonly OrganizationRole[] };

/** Anyone may call this route. */
export const Public = () =>
  applyDecorators(AllowAnonymous(), SetMetadata(POLICY_KEY, { kind: 'public' } satisfies Policy));

/** Any signed-in user may call this route. */
export const Authenticated = () =>
  SetMetadata(POLICY_KEY, { kind: 'authenticated' } satisfies Policy);

/**
 * Only members of the `:orgId` organization holding one of these roles may call this route.
 * With no roles listed, any member may.
 */
export const RequireRole = (...roles: OrganizationRole[]) =>
  SetMetadata(POLICY_KEY, {
    kind: 'organization',
    roles: roles.length > 0 ? roles : ORGANIZATION_ROLES,
  } satisfies Policy);
