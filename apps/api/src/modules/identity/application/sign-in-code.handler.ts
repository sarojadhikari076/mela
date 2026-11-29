import { LANGUAGES, DEFAULT_LANGUAGE, signInLinkFragment } from '@mela/contracts';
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
  z.object({ email: z.email(), signInPage: z.url().nullable().default(null), ...facts }),
  z.object({ phone: z.string().startsWith('+'), ...facts }),
]);

/**
 * Sends anyone's sign-in code from the worker (decision 1034, ADR 0015), an emailed one with a
 * button that signs in on the web page that asked, as Find my tickets' codes go:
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
      if (!(await this.mayEmail(contact.email))) {
        this.logger.warn('A sign-in code was not emailed: the address has had enough for now');

        return;
      }

      const { email, signInPage } = contact;
      const link =
        signInPage === null ? null : `${signInPage}#${signInLinkFragment({ email, code })}`;

      await this.email.send({
        to: email,
        tag: 'sign-in-code',
        ...(await renderSignInCodeEmail({ site: this.email.site, language, code, minutes, link })),
      });

      return;
    }

    const allowed = await this.mayText(contact.phone);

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

  /**
   * Whether the mobile may be texted one more code, within its hourly and daily allowance, which
   * also keeps what Mela pays for texts in bounds; as for an address, only where rate limits are
   * on, since on a machine with them off every browser test signs in to the same seeded mobiles.
   */
  private mayText(phone: string): ReturnType<CodeAllowance['take']> {
    return this.env.get('RATE_LIMITS') === 'on'
      ? this.allowance.take(phone, sendScopeName())
      : Promise.resolve('ALLOWED');
  }

  /**
   * Whether the address may be emailed one more code, within its five an hour and twenty a day
   * (decision 803). Since every sign-in is a code (ADR 0015), the allowance holds wherever
   * rate limits are on, as everywhere deployed must be, and not on a machine with them off, where
   * every browser test and the owner's own testing sign in to the same few addresses all day.
   */
  private async mayEmail(email: string): Promise<boolean> {
    return (
      this.env.get('RATE_LIMITS') !== 'on' ||
      (await this.allowance.takeAddress(email, sendScopeName())) === 'ALLOWED'
    );
  }
}
