import { Injectable } from '@nestjs/common';

import { EnvService } from '../config/env.service.js';

export type OutgoingEmail = { to: string; subject: string; html: string; text: string };

const REQUEST_TIMEOUT_MS = 10_000;

/** Delivers to Mailpit's inbox. A failure throws, so the job that called it is retried. */
@Injectable()
export class EmailSender {
  constructor(private readonly env: EnvService) {}

  async send({ to, subject, html, text }: OutgoingEmail): Promise<void> {
    const response = await fetch(`${this.env.get('MAILPIT_URL')}/api/v1/send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        From: { Email: this.env.get('EMAIL_FROM'), Name: 'TicketPulse' },
        To: [{ Email: to }],
        Subject: subject,
        HTML: html,
        Text: text,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Email was refused: ${String(response.status)}`);
    }
  }
}
