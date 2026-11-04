import { applyDecorators, SetMetadata } from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import {
  ORGANIZATION_ROLES,
  PLATFORM_ROLES,
  type OrganizationRole,
  type PlatformRole,
} from '@ticketpulse/contracts';

export const POLICY_KEY = 'ticketpulse:policy';
export const SUSPENSION_KEY = 'ticketpulse:allowed-while-suspended';

export type Policy =
  | { kind: 'public' }
  | { kind: 'authenticated' }
  | { kind: 'organization'; roles: readonly OrganizationRole[] }
  | { kind: 'platform'; roles: readonly PlatformRole[] };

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

/**
 * Only TicketPulse's own staff with one of these roles may call this route. With no roles listed,
 * any of them may. Doc 14, decision 270.
 */
export const RequirePlatformRole = (...roles: PlatformRole[]) =>
  SetMetadata(POLICY_KEY, {
    kind: 'platform',
    roles: roles.length > 0 ? roles : PLATFORM_ROLES,
  } satisfies Policy);

/**
 * A suspended organisation can only read, except through these routes: getting buyers their money
 * back and letting paid ticket holders in. Doc 14, decision 272.
 */
export const AllowWhileSuspended = () => SetMetadata(SUSPENSION_KEY, true);
