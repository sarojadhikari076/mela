import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';

import type { AuditLog } from '../../../core/audit/audit-log.js';
import { Authenticated, Public } from '../../../core/authorization/policy.js';
import type { TenantContext } from '../../../core/tenancy/tenant-context.js';
import type { TwoFactorPolicy } from '../../identity/index.js';
import type { EventStaffRepository } from '../infrastructure/event-staff.repository.js';
import type { OrganizationsRepository } from '../infrastructure/organizations.repository.js';
import { PolicyGuard } from './policy.guard.js';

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
}

function contextFor(handler: keyof Routes): ExecutionContext {
  return {
    getHandler: () => Reflect.get<Routes, keyof Routes>(Routes.prototype, handler),
    getClass: () => Routes,
    switchToHttp: () => ({ getRequest: () => ({ params: {}, user: { id: 'user' } }) }),
  } as unknown as ExecutionContext;
}

const guard = new PolicyGuard(
  new Reflector(),
  {} as OrganizationsRepository,
  {} as EventStaffRepository,
  {} as TenantContext,
  { enter: () => undefined } as unknown as AuditLog,
  {} as TwoFactorPolicy,
);

describe('PolicyGuard', () => {
  it('denies a route that declares no policy', async () => {
    await expect(guard.canActivate(contextFor('undeclared'))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('allows a public route', async () => {
    await expect(guard.canActivate(contextFor('open'))).resolves.toBe(true);
  });

  it('allows a signed-in user on an authenticated route', async () => {
    await expect(guard.canActivate(contextFor('signedIn'))).resolves.toBe(true);
  });
});
