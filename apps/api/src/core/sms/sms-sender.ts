import { toNepaliMobile } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '../config/env.service.js';

export type OutgoingSms = {
  /** A Nepali mobile as Mela stores it, `+9779XXXXXXXXX`. Anything else is refused. */
  to: string;
  text: string;
  /** What kind of SMS, such as `tickets`, for filtering in Mailpit. */
  tag: string;
};

export type SmsProvider = 'SPARROW' | 'MAILPIT';

/** `REFUSED` is final: the number can't be texted, so it is neither retried nor charged. */
export type SmsResult =
  | { outcome: 'SENT'; provider: SmsProvider; reference: string | null }
  | { outcome: 'REFUSED'; provider: SmsProvider; reason: string };

/**
 * Nothing reached a phone, and trying again later may work: no credits, Mela's own setup, or the
 * gateway unreachable. Thrown so the job that called it is retried. The message never carries the
 * number or the text, which would put a buyer's details in a log.
 */
export class SmsNotSentError extends Error {
  override readonly name = 'SmsNotSentError';
}

const REQUEST_TIMEOUT_MS = 10_000;
/** Sparrow's codes for a number it can't text. Doc 07, "Tickets by phone". */
const RECEIVER_REFUSED = new Set([1007, 1011]);
const LOCAL_ENVIRONMENTS = new Set(['development', 'test']);

type SparrowAnswer = { response_code?: number; response?: unknown };

type PostArgs = { headers: Record<string, string>; body: string };

/**
 * Texts a Nepali mobile, through Sparrow SMS wherever a token is set and to Mailpit otherwise, so
 * every SMS can be read there locally and tests read codes as they read emails (decision 448). One
 * class, as `EmailSender` is, because the choice is made once at boot.
 */
@Injectable()
export class SmsSender {
  constructor(private readonly env: EnvService) {}

  /** Who a message sent now goes through, which the message's row records. */
  get provider(): SmsProvider {
    return this.env.get('SPARROW_SMS_TOKEN') ? 'SPARROW' : 'MAILPIT';
  }

  /** A deployment without Sparrow offers no SMS at all, rather than taking orders it can't text. */
  get isAvailable(): boolean {
    return (
      Boolean(this.env.get('SPARROW_SMS_TOKEN')) || LOCAL_ENVIRONMENTS.has(this.env.get('NODE_ENV'))
    );
  }

  async send(sms: OutgoingSms): Promise<SmsResult> {
    const token = this.env.get('SPARROW_SMS_TOKEN');
    const provider: SmsProvider = token ? 'SPARROW' : 'MAILPIT';
    const to = toNepaliMobile(sms.to);

    if (!to) {
      return { outcome: 'REFUSED', provider, reason: 'Not a Nepali mobile' };
    }

    return token ? this.sendWithSparrow({ ...sms, to }, token) : this.sendToMailpit({ ...sms, to });
  }

  private async sendWithSparrow({ to, text }: OutgoingSms, token: string): Promise<SmsResult> {
    const response = await this.post(this.env.get('SPARROW_SMS_URL'), {
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      // Sparrow takes the ten digits after Nepal's country code.
      body: new URLSearchParams({
        token,
        from: this.env.get('SPARROW_SMS_FROM') ?? '',
        to: to.slice('+977'.length),
        text,
      }).toString(),
    });
    const answer = await readAnswer(response);

    if (response.ok) {
      return { outcome: 'SENT', provider: 'SPARROW', reference: null };
    }

    const reason = typeof answer.response === 'string' ? answer.response : 'No reason given';

    if (answer.response_code !== undefined && RECEIVER_REFUSED.has(answer.response_code)) {
      return { outcome: 'REFUSED', provider: 'SPARROW', reason };
    }

    throw new SmsNotSentError(
      `Sparrow refused the SMS: ${String(response.status)} ${String(answer.response_code ?? '')} ${reason}`,
    );
  }

  private async sendToMailpit({ to, text, tag }: OutgoingSms): Promise<SmsResult> {
    const response = await this.post(`${this.env.get('MAILPIT_URL')}/api/v1/send`, {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        From: { Email: this.env.get('EMAIL_FROM'), Name: 'SMS' },
        To: [{ Email: `${to.slice(1)}@sms.localhost` }],
        Subject: `SMS to ${to}`,
        Text: text,
        Tags: ['sms', tag],
      }),
    });

    if (!response.ok) {
      throw new SmsNotSentError(`Mailpit refused the SMS: ${String(response.status)}`);
    }

    return { outcome: 'SENT', provider: 'MAILPIT', reference: null };
  }

  /**
   * A request that never connected sent nothing, so it is `SmsNotSentError` and is retried. A
   * timeout is not: the gateway may have sent it, and the caller's row decides what happens.
   */
  private async post(url: string, init: PostArgs) {
    try {
      return await fetch(url, {
        method: 'POST',
        ...init,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw error;
      }

      throw new SmsNotSentError('The SMS gateway could not be reached', { cause: error });
    }
  }
}

async function readAnswer(response: Response): Promise<SparrowAnswer> {
  try {
    return (await response.json()) as SparrowAnswer;
  } catch {
    return {};
  }
}
