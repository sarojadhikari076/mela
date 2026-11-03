import { Injectable } from '@nestjs/common';
import { needsTwoFactor, type CurrentUser, type OrganizationRole } from '@ticketpulse/contracts';

import { EnvService } from '../../../core/config/env.service.js';
import { TwoFactorRequiredError } from '../domain/identity-errors.js';
import { UserDirectory } from './user-directory.js';

/** Better Auth adds this to the session's user once its two-factor plugin is on. */
export type SessionUser = { id: string; twoFactorEnabled?: boolean | null };

/** Doc 09: owners, admins and finance need a second factor. Doc 14, decision 249. */
@Injectable()
export class TwoFactorPolicy {
  private readonly enforced: boolean;

  constructor(
    private readonly users: UserDirectory,
    env: EnvService,
  ) {
    this.enforced = env.get('TWO_FACTOR_REQUIRED') === 'on';
  }

  async describe(user: SessionUser): Promise<Pick<CurrentUser, 'hasPassword' | 'twoFactor'>> {
    return {
      hasPassword: await this.users.hasPassword(user.id),
      twoFactor: { enabled: user.twoFactorEnabled === true, enforced: this.enforced },
    };
  }

  /** Cheap for almost everyone: only a privileged role without 2FA costs a query. */
  async assert(user: SessionUser, role: OrganizationRole): Promise<void> {
    const twoFactor = { enabled: user.twoFactorEnabled === true, enforced: this.enforced };

    if (!needsTwoFactor({ hasPassword: true, twoFactor }, role)) {
      return;
    }

    if (needsTwoFactor({ hasPassword: await this.users.hasPassword(user.id), twoFactor }, role)) {
      throw new TwoFactorRequiredError();
    }
  }
}
