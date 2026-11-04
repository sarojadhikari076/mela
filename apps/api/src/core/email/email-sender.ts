import { Injectable } from '@nestjs/common';
import type { EmailSite } from '@ticketpulse/emails';

import { EnvService } from '../config/env.service.js';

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
};

const REQUEST_TIMEOUT_MS = 10_000;

/** Delivers to Mailpit's inbox. A failure throws, so the job that called it is retried. */
@Injectable()
export class EmailSender {
  constructor(private readonly env: EnvService) {}

  /** Where templates point their links and images. */
  get site(): EmailSite {
    return { webUrl: this.env.get('WEB_URL'), dashboardUrl: this.env.get('DASHBOARD_URL') };
  }

  async send({ to, subject, html, text, attachments = [], tag }: OutgoingEmail): Promise<void> {
    const response = await fetch(`${this.env.get('MAILPIT_URL')}/api/v1/send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        From: { Email: this.env.get('EMAIL_FROM'), Name: 'TicketPulse' },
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
