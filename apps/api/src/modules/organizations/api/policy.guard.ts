import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { z } from 'zod';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { POLICY_KEY, type Policy } from '../../../core/authorization/policy.js';
import { EventNotAssignedError } from '../../../core/tenancy/event-scope.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { TwoFactorPolicy, type SessionUser } from '../../identity/index.js';
import { OrganizationNotFoundError } from '../domain/organization-errors.js';
import { EventStaffRepository } from '../infrastructure/event-staff.repository.js';
import { OrganizationsRepository } from '../infrastructure/organizations.repository.js';

const organizationIdSchema = z.uuid();

type AuthorizedRequest = {
  params: { orgId?: string; eventId?: string };
  ip?: string;
  user?: (SessionUser & { name: string; email: string }) | null;
};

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
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const policy = this.reflector.getAllAndOverride<Policy | undefined>(POLICY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!policy) {
      throw new ForbiddenException();
    }

    if (policy.kind === 'public') {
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

    await this.authorizeMember(request.params, request.user, policy.roles);

    return true;
  }

  private async authorizeMember(
    { orgId: organizationId, eventId }: AuthorizedRequest['params'],
    user: SessionUser,
    roles: readonly string[],
  ): Promise<void> {
    const userId = user.id;

    if (!organizationIdSchema.safeParse(organizationId).success || !organizationId) {
      throw new OrganizationNotFoundError();
    }

    const role = await this.organizations.findRole(organizationId, userId);

    // An outsider learns nothing: to them, another tenant's organization doesn't exist.
    if (!role) {
      throw new OrganizationNotFoundError();
    }

    if (!roles.includes(role)) {
      throw new ForbiddenException();
    }

    // After the role check, so someone the route would refuse anyway learns nothing more.
    await this.twoFactor.assert(user, role);

    this.tenant.enter(organizationId);
    this.tenant.enterMember({ userId, role });

    // Doc 03: door staff work the events they're assigned to, and no others.
    if (role === 'door_staff') {
      const eventIds = await this.eventStaff.eventIdsFor(organizationId, userId);

      this.tenant.enterEventScope(eventIds);

      if (eventId !== undefined && !eventIds.includes(eventId)) {
        throw new EventNotAssignedError();
      }
    }
  }
}
