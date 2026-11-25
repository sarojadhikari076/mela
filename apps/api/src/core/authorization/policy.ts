import {
  PLATFORM_ROLES,
  type AbilityAction,
  type AbilitySubject,
  type Feature,
  type OccasionAbility,
  type PlatformRole,
  type ProductLine,
} from '@mela/contracts';
import { applyDecorators, SetMetadata } from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';

export const POLICY_KEY = 'mela:policy';
export const SUSPENSION_KEY = 'mela:allowed-while-suspended';
export const EVENT_SLUG_KEY = 'mela:accepts-event-slug';
export const FEATURE_KEY = 'mela:requires-feature';
export const KEPT_FROM_STAFF_KEY = 'mela:kept-from-staff';
export const LINE_KEY = 'mela:requires-line';

export type Policy =
  | { kind: 'public' }
  | { kind: 'authenticated' }
  | { kind: 'organization'; action: AbilityAction; subject: AbilitySubject }
  | { kind: 'platform'; roles: readonly PlatformRole[] }
  /**
   * A family's proof of a number, with no Better Auth session (ADR 0013): `OccasionGuard`, which
   * `@RequireOccasion` and `@RequireFamilyProof` put on the route, decides. `ability` is what the
   * member must hold on the route's `:occasionId`, or null for a route about no function yet.
   */
  | { kind: 'family'; ability: OccasionAbility | null };

/** Anyone may call this route. */
export const Public = () =>
  applyDecorators(AllowAnonymous(), SetMetadata(POLICY_KEY, { kind: 'public' } satisfies Policy));

/** Any signed-in user may call this route. */
export const Authenticated = () =>
  SetMetadata(POLICY_KEY, { kind: 'authenticated' } satisfies Policy);

/**
 * Only a member of the `:orgId` organization whose role grants this action on this subject may
 * call the route. The grants are the `GRANTS` table in `packages/contracts`, which the dashboard
 * reads too, so a route and the button that calls it can't disagree (doc 14, decision 294).
 *
 * Which events a member may touch is not decided here. That is a per-request database read, so it
 * stays in `TenantContext` and in the tenant client's event scope.
 */
export const RequireAbility = (action: AbilityAction, subject: AbilitySubject) =>
  SetMetadata(POLICY_KEY, { kind: 'organization', action, subject } satisfies Policy);

/**
 * Only Mela's own staff with one of these roles may call this route. With no roles listed,
 * any of them may. Doc 14, decision 270.
 */
export const RequirePlatformRole = (...roles: PlatformRole[]) =>
  SetMetadata(POLICY_KEY, {
    kind: 'platform',
    roles: roles.length > 0 ? roles : PLATFORM_ROLES,
  } satisfies Policy);

/**
 * A file of the organiser's: an export, a report, working tickets or an invoice. Mela staff viewing
 * the organisation (decision 499) are refused it, as they are buyers' health answers (decision 588).
 * Marked on the route rather than matched on its address, because Express matches a route whatever
 * the address's case and with a slash on the end. Every organisation route that produces a file
 * carries it, which `authorization.test.ts` holds.
 */
export const KeptFromStaff = () => SetMetadata(KEPT_FROM_STAFF_KEY, true);

/**
 * A suspended organisation can only read, except through these routes: getting buyers their money
 * back and letting paid ticket holders in. Doc 14, decision 272.
 */
export const AllowWhileSuspended = () => SetMetadata(SUSPENSION_KEY, true);

/**
 * This route's `:eventId` may be the event's slug, as the dashboard's address for it is. Every
 * other route names an event by id, and `PolicyGuard` answers a slug there as a missing event
 * rather than letting it reach a uuid column. Decision 420.
 */
export const AcceptsEventSlug = () => SetMetadata(EVENT_SLUG_KEY, true);

/**
 * This route works only while Mela has the feature on for the `:orgId` organisation (decision
 * 498). Checked by `PolicyGuard` after membership, so an outsider still learns nothing; refused
 * with 403 `FEATURE_OFF`.
 */
export const RequireFeature = (feature: Feature) => SetMetadata(FEATURE_KEY, feature);

/**
 * This route belongs to a product line (decision 670): a venue's routes answer only an organisation
 * that offers a venue. Checked by `PolicyGuard` after membership, so an outsider still learns
 * nothing; refused with 403 `LINE_NOT_OFFERED`.
 */
export const RequireLine = (line: ProductLine) => SetMetadata(LINE_KEY, line);
