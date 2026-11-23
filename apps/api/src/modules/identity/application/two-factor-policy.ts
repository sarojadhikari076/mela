import {
  needsPlatformTwoFactor,
  needsTwoFactor,
  type CurrentUser,
  type OrganizationRole,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';

import { TwoFactorRequiredError } from '../domain/identity-errors.js';
import { hasLastingSignIn } from '../domain/sign-in-methods.js';

import { refusal } from './sign-in-method-policy.js';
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

  async describe(
    user: SessionUser,
  ): Promise<Pick<CurrentUser, 'hasPassword' | 'twoFactor' | 'platformRole'>> {
    const [hasPassword, access] = await Promise.all([
      this.users.hasPassword(user.id),
      this.users.platformAccess(user.id),
    ]);

    return {
      hasPassword,
      twoFactor: { enabled: user.twoFactorEnabled === true, enforced: this.enforced },
      platformRole: access?.role ?? null,
    };
  }

  /**
   * Mela staff can see every organisation, so they need 2FA wherever owners do, whatever
   * their own organisations. Doc 14, decision 270.
   */
  async assertForPlatform(user: SessionUser): Promise<void> {
    const twoFactor = { enabled: user.twoFactorEnabled === true, enforced: this.enforced };

    if (!needsPlatformTwoFactor({ hasPassword: true, twoFactor })) {
      return;
    }

    await this.refuseWithoutSecondFactor(user.id);
  }

  /** Cheap for almost everyone: only a privileged role without 2FA costs a query. */
  async assert(user: SessionUser, role: OrganizationRole): Promise<void> {
    const twoFactor = { enabled: user.twoFactorEnabled === true, enforced: this.enforced };

    if (!needsTwoFactor({ hasPassword: true, twoFactor }, role)) {
      return;
    }

    await this.refuseWithoutSecondFactor(user.id);
  }

  /**
   * A password asks for a second factor; Google or Apple checked who it is already (decision
   * 249). An account with neither was made by a code before decision 1058 and got its role then,
   * so it is stopped here too, and asked for a way in as a new one would be.
   */
  private async refuseWithoutSecondFactor(userId: string): Promise<void> {
    const methods = await this.users.signInMethods(userId);

    if (!methods || methods.password) {
      throw new TwoFactorRequiredError();
    }

    if (!hasLastingSignIn(methods)) {
      throw refusal(methods);
    }
  }
}
