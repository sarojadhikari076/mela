import { SOCIAL_VARIABLES, socialLinksFrom } from '@mela/contracts';
import type { EmailSite } from '@mela/emails';
import { Injectable } from '@nestjs/common';

import { EnvService } from '../config/env.service.js';

import { scopedIdempotencyKey } from './send-scope.js';

export type EmailAttachment = {
  filename: string;
  /** Base64. */
  content: string;
  contentType: string;
  /** Set for an image the HTML shows through `cid:`, rather than a file to open. */
  contentId?: string;
};

export type OutgoingEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: readonly EmailAttachment[];
  /** What kind of email, such as `order-confirmation`, for filtering in Mailpit and Resend. */
  tag?: string;
  /**
   * Names this one email, such as `refund-by-hand/<checkout id>`, so a job retried after it was
   * sent sends nothing more. Resend keeps a key for 24 hours (its `Idempotency-Key`).
   */
  idempotencyKey?: string;
};

const REQUEST_TIMEOUT_MS = 10_000;
const RESEND_ENDPOINT = 'https://api.resend.com/emails';
/** Resend accepts letters, numbers, underscores and dashes in a tag. Ours are kebab-case. */
const TAG_NAME = 'kind';

/**
 * Delivers an email, to Mailpit locally and to Resend wherever a key is set. A failure throws, so
 * the job that called it is retried.
 *
 * One class rather than two providers behind a token, because `EmailSender` is injected in eight
 * modules and a factory in each would be ceremony for a choice that is made once at boot. See
 * doc 14, decisions 096 and 302.
 */
@Injectable()
export class EmailSender {
  constructor(private readonly env: EnvService) {}

  /** Where templates point their links and images, and Mela's accounts for the footer. */
  get site(): EmailSite {
    const accounts = Object.fromEntries(
      SOCIAL_VARIABLES.map((variable) => [variable, this.env.get(variable)]),
    );

    return {
      webUrl: this.env.get('WEB_URL'),
      dashboardUrl: this.env.get('DASHBOARD_URL'),
      social: socialLinksFrom(accounts),
    };
  }

  async send(email: OutgoingEmail): Promise<void> {
    const key = this.env.get('RESEND_API_KEY');
    // Inside an outbox job, an email the caller didn't name gets the job's key for it (decision 810).
    const idempotencyKey = email.idempotencyKey ?? scopedIdempotencyKey(email.to, email.tag);
    const named = { ...email, ...(idempotencyKey !== undefined && { idempotencyKey }) };

    await (key ? this.sendWithResend(named, key) : this.sendToMailpit(named));
  }

  private async sendWithResend(
    { to, subject, html, text, attachments = [], tag, idempotencyKey }: OutgoingEmail,
    key: string,
  ): Promise<void> {
    const replyTo = this.env.get('EMAIL_REPLY_TO');

    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${key}`,
        ...(idempotencyKey !== undefined && { 'idempotency-key': idempotencyKey }),
      },
      body: JSON.stringify({
        from: `${this.env.get('EMAIL_FROM_NAME')} <${this.env.get('EMAIL_FROM')}>`,
        to: [to],
        subject,
        html,
        text,
        ...(replyTo && { reply_to: replyTo }),
        ...(tag && { tags: [{ name: TAG_NAME, value: tag }] }),
        ...(attachments.length > 0 && {
          attachments: attachments.map(({ filename, content, contentType, contentId }) => ({
            filename,
            content,
            content_type: contentType,
            ...(contentId && { content_id: contentId }),
          })),
        }),
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    // Resend answers 409 for a key already sent, or still sending, with another body: either way
    // this email has gone, or is going, once. A failed send keeps no key, so it isn't this.
    if (idempotencyKey !== undefined && response.status === 409) {
      return;
    }

    if (!response.ok) {
      // Resend explains a refusal in the body, and an unverified domain is the likeliest reason.
      throw new Error(
        `Resend refused the email: ${String(response.status)} ${await body(response)}`,
      );
    }
  }

  private async sendToMailpit({
    to,
    subject,
    html,
    text,
    attachments = [],
    tag,
  }: OutgoingEmail): Promise<void> {
    const response = await fetch(`${this.env.get('MAILPIT_URL')}/api/v1/send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        From: { Email: this.env.get('EMAIL_FROM'), Name: this.env.get('EMAIL_FROM_NAME') },
        To: [{ Email: to }],
        Subject: subject,
        HTML: html,
        Text: text,
        ...(tag && { Tags: [tag] }),
        Attachments: attachments.map(({ filename, content, contentType, contentId }) => ({
          Filename: filename,
          Content: content,
          ContentType: contentType,
          ...(contentId && { ContentID: contentId }),
        })),
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Email was refused: ${String(response.status)}`);
    }
  }
}

/** A refusal we can't read is still worth reporting, so reading the body never throws. */
async function body(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, 500);
  } catch {
    return '';
  }
}
