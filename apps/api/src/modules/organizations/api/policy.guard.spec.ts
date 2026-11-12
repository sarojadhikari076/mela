import type { Feature } from '@mela/contracts';
import { ForbiddenException, NotFoundException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';

import type { AuditLog } from '#core/audit/audit-log.js';
import {
  AllowWhileSuspended,
  Authenticated,
  Public,
  RequirePlatformRole,
  RequireAbility,
  RequireFeature,
} from '#core/authorization/policy.js';
import type { TenantContext } from '#core/tenancy/tenant-context.js';

import type { TwoFactorPolicy, UserDirectory } from '../../identity/index.js';
import {
  FeatureOffError,
  type FeatureGate,
  type ViewGrants,
} from '../../platform-settings/index.js';
import { OrganizationSuspendedError } from '../domain/organization-errors.js';
import type { EventStaffRepository } from '../infrastructure/event-staff.repository.js';
import type { OrganizationsRepository } from '../infrastructure/organizations.repository.js';

import { PolicyGuard } from './policy.guard.js';

const ORG_ID = '019a3f0e-0000-7000-8000-000000000001';

class Routes {
  undeclared(): void {
    return undefined;
  }

  @Public()
  open(): void {
    return undefined;
  }

  @Authenticated()
  signedIn(): void {
    return undefined;
  }

  @RequirePlatformRole()
  anyStaff(): void {
    return undefined;
  }

  @RequirePlatformRole('ADMIN')
  adminsOnly(): void {
    return undefined;
  }

  @RequireAbility('read', 'Organization')
  member(): void {
    return undefined;
  }

  @RequireAbility('read', 'Organization')
  @AllowWhileSuspended()
  refund(): void {
    return undefined;
  }

  @RequireAbility('read', 'Organization')
  @RequireFeature('guestLists')
  guests(): void {
    return undefined;
  }
}

function contextFor(handler: keyof Routes, method = 'GET'): ExecutionContext {
  return {
    getHandler: () => Reflect.get<Routes, keyof Routes>(Routes.prototype, handler),
    getClass: () => Routes,
    switchToHttp: () => ({
      getRequest: () => ({ method, params: { orgId: ORG_ID }, user: { id: 'user' } }),
    }),
  } as unknown as ExecutionContext;
}

type GuardForArgs = {
  platformRole?: 'ADMIN' | 'SUPPORT' | null;
  isDisabled?: boolean;
  isSuspended?: boolean;
  featureOn?: boolean;
};

function guardFor({
  platformRole = null,
  isDisabled = false,
  isSuspended = false,
  featureOn = true,
}: GuardForArgs = {}) {
  return new PolicyGuard(
    new Reflector(),
    {
      findAccess: () => Promise.resolve({ role: 'owner', isSuspended }),
    } as unknown as OrganizationsRepository,
    {} as EventStaffRepository,
    { enter: () => undefined, enterMember: () => undefined } as unknown as TenantContext,
    { enter: () => undefined } as unknown as AuditLog,
    {
      assert: () => Promise.resolve(),
      assertForPlatform: () => Promise.resolve(),
    } as unknown as TwoFactorPolicy,
    {
      platformAccess: () => Promise.resolve({ role: platformRole, isDisabled }),
    } as unknown as UserDirectory,
    {
      assertOn: (_organizationId: string, feature: Feature) =>
        featureOn ? Promise.resolve() : Promise.reject(new FeatureOffError(feature)),
    } as unknown as FeatureGate,
    {
      activeFor: () => Promise.resolve(null),
      noteViewed: () => undefined,
    } as unknown as ViewGrants,
  );
}

describe('PolicyGuard', () => {
  it('refuses a route whose feature Mela has switched off, after the member checks', async () => {
    await expect(guardFor().canActivate(contextFor('guests'))).resolves.toBe(true);
    await expect(
      guardFor({ featureOn: false }).canActivate(contextFor('guests')),
    ).rejects.toBeInstanceOf(FeatureOffError);
  });

  it('denies a route that declares no policy', async () => {
    await expect(guardFor().canActivate(contextFor('undeclared'))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('allows a public route', async () => {
    await expect(guardFor().canActivate(contextFor('open'))).resolves.toBe(true);
  });

  it('allows a signed-in user on an authenticated route', async () => {
    await expect(guardFor().canActivate(contextFor('signedIn'))).resolves.toBe(true);
  });

  describe('platform routes', () => {
    it('answers anyone who isn’t staff as if the route didn’t exist', async () => {
      await expect(guardFor().canActivate(contextFor('anyStaff'))).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('refuses staff whose account is disabled', async () => {
      const guard = guardFor({ platformRole: 'ADMIN', isDisabled: true });

      await expect(guard.canActivate(contextFor('anyStaff'))).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('lets support read, and keeps admin actions to admins', async () => {
      const support = guardFor({ platformRole: 'SUPPORT' });

      await expect(support.canActivate(contextFor('anyStaff'))).resolves.toBe(true);
      await expect(support.canActivate(contextFor('adminsOnly', 'POST'))).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      await expect(
        guardFor({ platformRole: 'ADMIN' }).canActivate(contextFor('adminsOnly', 'POST')),
      ).resolves.toBe(true);
    });
  });

  describe('a suspended organisation', () => {
    const guard = guardFor({ isSuspended: true });

    it('can still read', async () => {
      await expect(guard.canActivate(contextFor('member'))).resolves.toBe(true);
    });

    it('can’t change anything', async () => {
      await expect(guard.canActivate(contextFor('member', 'POST'))).rejects.toBeInstanceOf(
        OrganizationSuspendedError,
      );
    });

    it('can still refund and let people in', async () => {
      await expect(guard.canActivate(contextFor('refund', 'POST'))).resolves.toBe(true);
    });
  });
});
