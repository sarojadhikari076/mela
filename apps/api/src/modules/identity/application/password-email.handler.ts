import { renderPasswordChangedEmail, renderPasswordResetEmail } from '@mela/emails';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { symmetricDecrypt } from 'better-auth/crypto';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { EmailSender } from '#core/email/email-sender.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import {
  PASSWORD_CHANGED_TOPIC,
  PASSWORD_RESET_REQUESTED_TOPIC,
  RESET_LINK_MINUTES,
} from '../infrastructure/password-outbox.js';

import { firstName } from './first-name.js';
import { UserDirectory } from './user-directory.js';

export { PASSWORD_CHANGED_TOPIC, PASSWORD_RESET_REQUESTED_TOPIC };

const resetSchema = z.object({ userId: z.uuid(), encryptedToken: z.string().min(1) });
const changedSchema = z.object({ userId: z.uuid() });

/**
 * Sends both emails from the worker, so asking for a reset takes as long whether or not the
 * address has an account. The link's fragment never reaches a server, so it can't reach a log.
 */
@Injectable()
export class PasswordEmailHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly users: UserDirectory,
    private readonly email: EmailSender,
    private readonly env: EnvService,
  ) {}

  onModuleInit(): void {
    this.registry.on(PASSWORD_RESET_REQUESTED_TOPIC, (payload) =>
      this.handleResetRequested(payload),
    );
    this.registry.on(PASSWORD_CHANGED_TOPIC, (payload) => this.handlePasswordChanged(payload));
  }

  async handleResetRequested(payload: unknown): Promise<void> {
    const { userId, encryptedToken } = resetSchema.parse(payload);
    const user = (await this.users.findByIds([userId])).get(userId);

    // The account was deleted before the job ran.
    if (!user) {
      return;
    }

    const token = await symmetricDecrypt({
      key: this.env.get('BETTER_AUTH_SECRET'),
      data: encryptedToken,
    });

    await this.email.send({
      to: user.email,
      tag: 'password-reset',
      ...(await renderPasswordResetEmail({
        site: this.email.site,
        name: firstName(user.name),
        language: user.language,
        url: `${this.env.get('DASHBOARD_URL')}/reset-password#${token}`,
        minutes: RESET_LINK_MINUTES,
      })),
    });
  }

  async handlePasswordChanged(payload: unknown): Promise<void> {
    const { userId } = changedSchema.parse(payload);
    const user = (await this.users.findByIds([userId])).get(userId);

    if (!user) {
      return;
    }

    await this.email.send({
      to: user.email,
      tag: 'password-changed',
      ...(await renderPasswordChangedEmail({
        site: this.email.site,
        name: firstName(user.name),
        language: user.language,
        resetUrl: `${this.env.get('DASHBOARD_URL')}/forgot-password`,
      })),
    });
  }
}
