import type { Language, LookupContact } from '@mela/contracts';
import { lookupCodeSms, type EmailSite, type RenderedEmail } from '@mela/emails';
import { Injectable, Logger } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { EmailSender } from '#core/email/email-sender.js';
import { sendScopeName } from '#core/email/send-scope.js';
import { SmsNotSentError, SmsSender } from '#core/sms/sms-sender.js';
import { Clock } from '#core/time/clock.js';

import { CodeAllowance } from '../../messaging/index.js';
import {
  hashLookupCode,
  hashLookupContact,
  type LookupPurpose,
  newLookupCode,
} from '../domain/lookup-code.js';
import { TicketLookupsRepository } from '../infrastructure/ticket-lookups.repository.js';

/** How long a code works, by email or by SMS. */
const LOOKUP_CODE_MINUTES = 15;

const MINUTE_MS = 60_000;

export type CodeEmailFacts = { site: EmailSite; language: Language; code: string; minutes: number };

export type CodeEmail = {
  tag: string;
  render: (facts: CodeEmailFacts) => Promise<RenderedEmail>;
};

export type CodeRequest = {
  contact: LookupContact;
  purpose: LookupPurpose;
  language: Language;
  /** Whether there is anything for the code to open. Nothing is sent when there isn't. */
  isKnown: () => Promise<boolean>;
  /** How it reads by email. By SMS it is `lookupCodeSms`, which names no event. */
  email: CodeEmail;
};

/**
 * A code that only ever goes by SMS, such as a palace family's (decision 922): a number, and the
 * tag its text is logged under. It passes every limit an emailed request's number does.
 */
export type TextedCodeRequest = Omit<CodeRequest, 'contact' | 'email'> & {
  phone: string;
  tag: string;
};

/**
 * Makes and sends the code that proves a buyer owns an address or a number, for Find my tickets
 * and both halves of My data (decision 455). Here, in the worker, and not in the request, so the
 * answer takes as long whether or not the contact is known, and the code is never in the outbox.
 *
 * A contact with nothing to open gets nothing, and asking again within a minute sends nothing, so
 * this can't fill a stranger's inbox or text a stranger. A number passes the same hourly and daily
 * limits as checkout's codes too, because each SMS is Mela's own cost, and an address has hourly
 * and daily limits of its own (decision 803).
 */
@Injectable()
export class LookupCodeIssuer {
  private readonly logger = new Logger(LookupCodeIssuer.name);

  constructor(
    private readonly lookups: TicketLookupsRepository,
    private readonly email: EmailSender,
    private readonly sms: SmsSender,
    private readonly allowance: CodeAllowance,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /** By SMS alone: there is no address to render an email for, so none is asked for. */
  text({ phone, tag, ...rest }: TextedCodeRequest): Promise<void> {
    return this.issue({ ...rest, contact: { phone }, email: { tag, render: notEmailed } });
  }

  async issue(request: CodeRequest): Promise<void> {
    const { contact, purpose } = request;
    const now = this.clock.now();
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const contactHash = hashLookupContact(contact, secret, purpose);
    const existing = await this.lookups.find(contactHash);

    await this.lookups.deleteExpired(now);

    if (
      (existing && now.getTime() - existing.createdAt.getTime() < MINUTE_MS) ||
      !(await request.isKnown()) ||
      !(await this.mayText(contact))
    ) {
      return;
    }

    const code = newLookupCode(contact);
    const codeHash = hashLookupCode(contact, code, secret, purpose);

    await this.lookups.replace({
      contactHash,
      codeHash,
      expiresAt: new Date(now.getTime() + LOOKUP_CODE_MINUTES * MINUTE_MS),
      createdAt: now,
    });

    try {
      if (!(await this.deliver(request, code, codeHash))) {
        await this.lookups.remove(contactHash);
      }
    } catch (error) {
      // Nothing went, so the job's retry must be free to send it, which the minute's rule would
      // refuse. A text that timed out may have reached the phone, so its code stays and the retry
      // sends nothing new within the minute (decision 804).
      if ('email' in contact || error instanceof SmsNotSentError) {
        await this.lookups.remove(contactHash);
      }

      throw error;
    }
  }

  /**
   * Within the address's own limits, or the number's and Mela's daily ones, counted once for the
   * job asking however often it is retried (decision 814).
   */
  private async mayText(contact: LookupContact): Promise<boolean> {
    const job = sendScopeName();

    if ('email' in contact) {
      const answer = await this.allowance.takeAddress(contact.email, job);

      if (answer !== 'ALLOWED') {
        this.logger.warn('A lookup code was not emailed: the address has had enough for now');
      }

      return answer === 'ALLOWED';
    }

    const answer = await this.allowance.take(contact.phone, job);

    if (answer !== 'ALLOWED') {
      this.logger.warn(`A lookup code was not texted: ${answer}`);
    }

    return answer === 'ALLOWED';
  }

  /** False when the gateway refused the number for good, which no retry would change. */
  private async deliver(
    { contact, purpose, language, email }: CodeRequest,
    code: string,
    codeHash: string,
  ): Promise<boolean> {
    const minutes = LOOKUP_CODE_MINUTES;

    if ('email' in contact) {
      await this.email.send({
        to: contact.email,
        tag: email.tag,
        // Named by its code, not by the job: a retry makes a new code, and the job's key would have
        // Resend drop it as sent while the buyer held a code that no longer works (decision 814).
        idempotencyKey: `lookup-code/${codeHash}`,
        ...(await email.render({ site: this.email.site, language, code, minutes })),
      });

      return true;
    }

    const result = await this.sms.send({
      to: contact.phone,
      text: lookupCodeSms({ language, code, purpose, minutes }),
      tag: `${email.tag}-sms`,
    });

    if (result.outcome === 'REFUSED') {
      this.logger.warn(`A lookup code was refused by ${result.provider}: ${result.reason}`);

      return false;
    }

    return true;
  }
}

/** A texted code's stand-in for an email it never has: `deliver` texts a number and never renders. */
function notEmailed(): Promise<RenderedEmail> {
  return Promise.reject(new Error('A texted code has no email to render'));
}
