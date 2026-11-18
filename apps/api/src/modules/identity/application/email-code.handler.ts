import { renderVerifyEmail } from '@mela/emails';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { symmetricDecrypt } from 'better-auth/crypto';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { EmailSender } from '#core/email/email-sender.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import {
  EMAIL_CODE_MINUTES,
  EMAIL_CODE_REQUESTED_TOPIC,
} from '../infrastructure/email-verification.js';

import { firstName } from './first-name.js';
import { UserDirectory } from './user-directory.js';

export { EMAIL_CODE_REQUESTED_TOPIC };

const requestedSchema = z.object({ email: z.email(), encryptedCode: z.string().min(1) });

/** Sends the code that confirms a new account's address, from the worker (decision 761). */
@Injectable()
export class EmailCodeHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly users: UserDirectory,
    private readonly email: EmailSender,
    private readonly env: EnvService,
  ) {}

  onModuleInit(): void {
    this.registry.on(EMAIL_CODE_REQUESTED_TOPIC, (payload) => this.handleCodeRequested(payload));
  }

  async handleCodeRequested(payload: unknown): Promise<void> {
    const { email, encryptedCode } = requestedSchema.parse(payload);
    const user = await this.users.findByEmail(email);

    // The account was deleted before the job ran.
    if (!user) {
      return;
    }

    const code = await symmetricDecrypt({
      key: this.env.get('BETTER_AUTH_SECRET'),
      data: encryptedCode,
    });

    await this.email.send({
      to: user.email,
      tag: 'verify-email',
      ...(await renderVerifyEmail({
        site: this.email.site,
        name: firstName(user.name),
        language: user.language,
        code,
        minutes: EMAIL_CODE_MINUTES,
      })),
    });
  }
}
