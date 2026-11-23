import { LANGUAGES, DEFAULT_LANGUAGE } from '@mela/contracts';
import { renderSignInCodeEmail, signInCodeSms } from '@mela/emails';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { symmetricDecrypt } from 'better-auth/crypto';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { EmailSender } from '#core/email/email-sender.js';
import { sendScopeName } from '#core/email/send-scope.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { SmsSender } from '#core/sms/sms-sender.js';

import { CodeAllowance } from '../../messaging/index.js';
import {
  SIGN_IN_CODE_MINUTES,
  SIGN_IN_CODE_REQUESTED_TOPIC,
} from '../infrastructure/sign-in-codes.js';

const facts = {
  encryptedCode: z.string().min(1),
  language: z.enum(LANGUAGES).default(DEFAULT_LANGUAGE),
};

const requestedSchema = z.union([
  z.object({ email: z.email(), ...facts }),
  z.object({ phone: z.string().startsWith('+'), ...facts }),
]);

/**
 * Sends a buyer's sign-in code from the worker (decision 1034), as Find my tickets' codes go:
 * within an address's hourly and daily limits, or a number's and Mela's daily ceiling, counted
 * once for the job however often it retries (decisions 803 and 814). A code over a limit is
 * dropped, and the sign-in screen offers another later.
 */
@Injectable()
export class SignInCodeHandler implements OnModuleInit {
  private readonly logger = new Logger(SignInCodeHandler.name);

  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly email: EmailSender,
    private readonly sms: SmsSender,
    private readonly allowance: CodeAllowance,
    private readonly env: EnvService,
  ) {}

  onModuleInit(): void {
    this.registry.on(SIGN_IN_CODE_REQUESTED_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const { encryptedCode, language, ...contact } = requestedSchema.parse(payload);
    const code = await symmetricDecrypt({
      key: this.env.get('BETTER_AUTH_SECRET'),
      data: encryptedCode,
    });
    const minutes = SIGN_IN_CODE_MINUTES;

    if ('email' in contact) {
      if ((await this.allowance.takeAddress(contact.email, sendScopeName())) !== 'ALLOWED') {
        this.logger.warn('A sign-in code was not emailed: the address has had enough for now');

        return;
      }

      await this.email.send({
        to: contact.email,
        tag: 'sign-in-code',
        ...(await renderSignInCodeEmail({ site: this.email.site, language, code, minutes })),
      });

      return;
    }

    const allowed = await this.allowance.take(contact.phone, sendScopeName());

    if (allowed !== 'ALLOWED') {
      this.logger.warn(`A sign-in code was not texted: ${allowed}`);

      return;
    }

    const result = await this.sms.send({
      to: contact.phone,
      text: signInCodeSms({ language, code, minutes }),
      tag: 'sign-in-code-sms',
    });

    if (result.outcome === 'REFUSED') {
      this.logger.warn(`A sign-in code was refused by ${result.provider}: ${result.reason}`);
    }
  }
}
