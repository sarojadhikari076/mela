import {
  type AbilitySubject,
  abilityFor,
  actionNeedsTwoFactor,
  includesLine,
  isEventScoped,
  type Feature,
  type ProductLine,
} from '@mela/contracts';
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { z } from 'zod';

import { AuditLog } from '#core/audit/audit-log.js';
import {
  EVENT_SLUG_KEY,
  FEATURE_KEY,
  KEPT_FROM_STAFF_KEY,
  LINE_KEY,
  POLICY_KEY,
  SUSPENSION_KEY,
  type Policy,
} from '#core/authorization/policy.js';
import { EventIdRequiredError, EventNotAssignedError } from '#core/tenancy/event-scope.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import {
  TwoFactorPolicy,
  UserDirectory,
  type SessionStrength,
  type SessionUser,
} from '../../identity/index.js';
import {
  FeatureGate,
  ReadOnlyViewError,
  StaffViewRestrictedError,
  ViewGrants,
} from '../../platform-settings/index.js';
import {
  LineNotOfferedError,
  OrganizationNotFoundError,
  OrganizationSuspendedError,
} from '../domain/organization-errors.js';
import { EventStaffRepository } from '../infrastructure/event-staff.repository.js';
import { OrganizationsRepository } from '../infrastructure/organizations.repository.js';

const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

const organizationIdSchema = z.uuid();

/**
 * Policies this guard lets through: a public route, and a family's, whose own guard checks the
 * proof of a number (ADR 0013).
 */
function isDecidedElsewhere(
  policy: Policy,
): policy is Extract<Policy, { kind: 'public' | 'family' }> {
  return policy.kind === 'public' || policy.kind === 'family';
}

/** Requests that change nothing, which a suspended organisation can still make. */
const READS = new Set(['GET', 'HEAD']);

type StaffViewArgs = { subject: AbilitySubject; keptFromStaff: boolean };

type AuthorizedRequest = {
  method: string;
  url?: string;
  params: { orgId?: string; eventId?: string };
  ip?: string;
  user?: (SessionUser & { name: string; email: string }) | null;
  /**
   * What Better Auth's guard read for the request, its session row beside its user: the row says
   * how the session began and whether it passed two-step (ADR 0015).
   */
  session?: { session?: SessionStrength } | null;
};

/** The session row of a signed-in request, or null for one that isn't. */
const sessionOf = (request: AuthorizedRequest): SessionStrength => request.session?.session ?? null;

/**
 * Deny by default: a route with no policy can't be reached. Better Auth's guard resolves the
 * session first. See docs/08-api-design.md and the tenancy layers in doc 06.
 */
@Injectable()
export class PolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly organizations: OrganizationsRepository,
    private readonly eventStaff: EventStaffRepository,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly twoFactor: TwoFactorPolicy,
    private readonly users: UserDirectory,
    private readonly features: FeatureGate,
    private readonly views: ViewGrants,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const policy = this.reflector.getAllAndOverride<Policy | undefined>(POLICY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!policy) {
      throw new ForbiddenException();
    }

    if (isDecidedElsewhere(policy)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthorizedRequest>();

    if (!request.user) {
      throw new UnauthorizedException();
    }

    const { id, name, email } = request.user;

    this.audit.enter({ id, name, email, ip: request.ip ?? null });

    if (policy.kind === 'authenticated') {
      return true;
    }

    if (policy.kind === 'platform') {
      await this.authorizeStaff(request.user, sessionOf(request), policy.roles);

      return true;
    }

    const keptFromStaff =
      this.reflector.getAllAndOverride<boolean | undefined>(KEPT_FROM_STAFF_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) === true;
    const access = await this.authorizeMember(request, request.user, policy, keptFromStaff);

    // After the member checks, so an outsider learns nothing from the answer.
    this.assertEventAddress(context, request.params.eventId);
    const allowedWhileSuspended = this.reflector.getAllAndOverride<boolean | undefined>(
      SUSPENSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (access.isSuspended && !READS.has(request.method) && !allowedWhileSuspended) {
      throw new OrganizationSuspendedError();
    }

    const feature = this.reflector.getAllAndOverride<Feature | undefined>(FEATURE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (feature !== undefined && request.params.orgId !== undefined) {
      await this.features.assertOn(request.params.orgId, feature);
    }

    await this.assertLine(context, request.params.orgId);

    return true;
  }

  /** A venue's routes answer only an organisation that offers a venue (decision 670). */
  private async assertLine(context: ExecutionContext, organizationId: string | undefined) {
    const line = this.reflector.getAllAndOverride<ProductLine | undefined>(LINE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (line === undefined || organizationId === undefined) {
      return;
    }

    const offers = await this.organizations.findOffers(organizationId);

    if (!offers || !includesLine(offers, line)) {
      throw new LineNotOfferedError();
    }
  }

  /**
   * Mela staff viewing this organisation (decision 499) read as an admin, who can read everything,
   * and are refused every change. Asked only once someone isn't a member, so it costs a member
   * nothing. A staff member who lost their role mid-view loses the view with it.
   *
   * Two reads stay with the organiser (decision 588): buyers' health answers, and exports.
   */
  private async staffView(
    request: AuthorizedRequest,
    user: SessionUser,
    organizationId: string,
    { subject, keptFromStaff }: StaffViewArgs,
  ): Promise<{ role: 'admin'; isSuspended: boolean } | null> {
    const grant = await this.views.activeFor(user.id, organizationId);
    const staff = grant && (await this.users.platformAccess(user.id));

    if (!grant || !staff?.role || staff.isDisabled) {
      return null;
    }

    this.twoFactor.assertForPlatform(user, sessionOf(request));

    if (!READS.has(request.method)) {
      throw new ReadOnlyViewError();
    }

    // By the route's own mark: the address can be spelt in capitals or end in a slash and still
    // reach the same handler.
    if (subject === 'SensitiveAnswer' || keptFromStaff) {
      throw new StaffViewRestrictedError();
    }

    // Noted once it answers, by `StaffViewPages` (decision 807).
    this.views.markViewing(request, grant.id);

    return { role: 'admin', isSuspended: false };
  }

  /** Only reading an event takes its web address. Every other route names it by id. */
  private assertEventAddress(context: ExecutionContext, eventId: string | undefined): void {
    const acceptsSlug = this.reflector.getAllAndOverride<boolean | undefined>(EVENT_SLUG_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (eventId !== undefined && !UUID.test(eventId) && acceptsSlug !== true) {
      throw new EventIdRequiredError();
    }
  }

  /**
   * Mela staff. Anyone else gets a 404, as for an organisation they're not in, so the
   * console's existence tells an outsider nothing. Doc 14, decision 270.
   */
  private async authorizeStaff(
    user: SessionUser,
    session: SessionStrength,
    roles: readonly string[],
  ): Promise<void> {
    const access = await this.users.platformAccess(user.id);

    if (!access?.role || access.isDisabled) {
      throw new NotFoundException();
    }

    if (!roles.includes(access.role)) {
      throw new ForbiddenException();
    }

    this.twoFactor.assertForPlatform(user, session);
  }

  private async authorizeMember(
    request: AuthorizedRequest,
    user: SessionUser,
    policy: Extract<Policy, { kind: 'organization' }>,
    keptFromStaff: boolean,
  ): Promise<{ isSuspended: boolean }> {
    const { orgId: organizationId, eventId } = request.params;
    const userId = user.id;

    if (!organizationIdSchema.safeParse(organizationId).success || !organizationId) {
      throw new OrganizationNotFoundError();
    }

    const access =
      (await this.organizations.findAccess(organizationId, userId)) ??
      (await this.staffView(request, user, organizationId, {
        subject: policy.subject,
        keptFromStaff,
      }));

    // An outsider learns nothing: to them, another tenant's organization doesn't exist.
    if (!access) {
      throw new OrganizationNotFoundError();
    }

    const { role, isSuspended } = access;

    if (!abilityFor(role).can(policy.action, policy.subject)) {
      throw new ForbiddenException();
    }

    // After the role check, so someone the route would refuse anyway learns nothing more. Only
    // for a change that moves money or the team (decision 596): reading asks for nothing.
    if (!READS.has(request.method) && actionNeedsTwoFactor(policy.action, policy.subject)) {
      this.twoFactor.assert(user, sessionOf(request), role);
    }

    this.tenant.enter(organizationId);
    this.tenant.enterMember({ userId, role });

    // Doc 03: event managers and door staff work the events they're assigned to, and no others.
    if (isEventScoped(role)) {
      const eventIds = await this.eventStaff.eventIdsFor(organizationId, userId);

      this.tenant.enterEventScope(eventIds);

      // An event's address, which only reading an event accepts, is held to the same list by the
      // tenant client's event scope, as every query is.
      if (eventId !== undefined && UUID.test(eventId) && !eventIds.includes(eventId)) {
        throw new EventNotAssignedError();
      }
    }

    return { isSuspended };
  }
}
