import { Injectable } from '@nestjs/common';

import { SignInMethodNeededError } from '../domain/identity-errors.js';
import {
  canSetFirstPassword,
  hasLastingSignIn,
  type SignInMethods,
} from '../domain/sign-in-methods.js';

import { UserDirectory } from './user-directory.js';

/**
 * Decision 1058: an account made by a code owns no organisation, joins no team and holds no Mela
 * role until it has a password, or Google or Apple. The one place that rule is asked.
 */
@Injectable()
export class SignInMethodPolicy {
  constructor(private readonly users: UserDirectory) {}

  /**
   * Refuses an account with no way in but a code. `detail` words it for whoever is asking, when
   * that is someone else, such as a Mela admin giving it a role.
   */
  async assertLasting(userId: string, detail?: string): Promise<void> {
    const methods = await this.users.signInMethods(userId);

    if (methods && !hasLastingSignIn(methods)) {
      throw refusal(methods, detail);
    }
  }
}

export function refusal(methods: SignInMethods, detail?: string): SignInMethodNeededError {
  return new SignInMethodNeededError(detail, { canSetPassword: canSetFirstPassword(methods) });
}
