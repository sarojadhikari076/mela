import {
  needsPlatformTwoFactor,
  needsTwoFactor,
  type CurrentUser,
  type OrganizationRole,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';

import { TwoFactorRequiredError, TwoStepNeededError } from '../domain/identity-errors.js';
import { hasPassed, type SessionStrength } from '../domain/session-strength.js';

import { UserDirectory } from './user-directory.js';

/** Better Auth adds this to the session's user once its two-factor plugin is on. */
export type SessionUser = { id: string; twoFactorEnabled?: boolean | null };

/**
 * Doc 09: owners, admins and finance, and Mela staff, need a second factor for protected work
 * (decisions 249, 270 and 596). Since nobody has a password (ADR 0015), it is the session that
 * passes it: a code's session with the authenticator app, once; Google's or Apple's as it is.
 */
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
    session: SessionStrength,
  ): Promise<Pick<CurrentUser, 'twoFactor' | 'platformRole'>> {
    const access = await this.users.platformAccess(user.id);

    return { twoFactor: this.twoFactorOf(user, session), platformRole: access?.role ?? null };
  }

  /**
   * Mela staff can see every organisation, so they need two-step wherever owners do, whatever
   * their own organisations. Doc 14, decision 270.
   */
  assertForPlatform(user: SessionUser, session: SessionStrength): void {
    const twoFactor = this.twoFactorOf(user, session);

    if (needsPlatformTwoFactor({ twoFactor })) {
      throw this.refusal(twoFactor.enabled);
    }
  }

  /** Free for almost everyone: only a privileged role's unchecked code session is stopped. */
  assert(user: SessionUser, session: SessionStrength, role: OrganizationRole): void {
    const twoFactor = this.twoFactorOf(user, session);

    if (needsTwoFactor({ twoFactor }, role)) {
      throw this.refusal(twoFactor.enabled);
    }
  }

  private twoFactorOf(user: SessionUser, session: SessionStrength): CurrentUser['twoFactor'] {
    return {
      enabled: user.twoFactorEnabled === true,
      enforced: this.enforced,
      passed: hasPassed(session),
    };
  }

  /** Set the app up first, or, with it set up, enter its code for this session. */
  private refusal(enabled: boolean): TwoFactorRequiredError | TwoStepNeededError {
    return enabled ? new TwoStepNeededError() : new TwoFactorRequiredError();
  }
}
