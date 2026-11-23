import { Injectable } from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';

import { PrismaService } from '#core/database/prisma.service.js';

import { EmailAddressNeededError, PasswordAlreadySetError } from '../domain/identity-errors.js';
import { isStandInAddress } from '../domain/sign-in-methods.js';
import { queuePasswordChanged } from '../infrastructure/password-outbox.js';

import { UserDirectory } from './user-directory.js';

type SetFirstPasswordArgs = { userId: string; password: string; headers: Headers };

/**
 * A first password for an account made by a code or by Google or Apple (decision 1058), so it can
 * own an organisation or join a team and sign in again once this session ends. Better Auth's own
 * `setPassword` is server-only, so this route is the one way to it, for the session's own account.
 */
@Injectable()
export class FirstPassword {
  constructor(
    private readonly users: UserDirectory,
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  async set({ userId, password, headers }: SetFirstPasswordArgs): Promise<void> {
    const methods = await this.users.signInMethods(userId);

    if (!methods || methods.password) {
      throw new PasswordAlreadySetError();
    }

    // A mobile's account has a stand-in address, so a password could never sign it in.
    if (isStandInAddress(methods.email)) {
      throw new EmailAddressNeededError();
    }

    await this.auth.api.setPassword({ body: { newPassword: password }, headers });
    // The address hears of it, as of any change to a password: the record, and the alarm.
    await queuePasswordChanged(this.prisma, userId);
  }
}
