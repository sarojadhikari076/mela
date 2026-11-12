import {
  postToGateway,
  SmsNotSentError,
  type OutgoingSms,
  type SmsGateway,
  type SmsResult,
} from './sms-gateway.js';

export type MailpitSettings = { url: string; from: string };

/**
 * Locally and in tests, an SMS is an email to `<number>@sms.localhost` in Mailpit, tagged `sms`, so
 * the owner can read every SMS there and browser tests read codes as they read emailed ones.
 */
export class MailpitSms implements SmsGateway {
  readonly provider = 'MAILPIT';

  constructor(private readonly settings: MailpitSettings) {}

  async send({ to, text, tag }: OutgoingSms): Promise<SmsResult> {
    const response = await postToGateway(`${this.settings.url}/api/v1/send`, {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        From: { Email: this.settings.from, Name: 'SMS' },
        To: [{ Email: `${to.slice(1)}@sms.localhost` }],
        Subject: `SMS to ${to}`,
        Text: text,
        Tags: ['sms', tag],
      }),
    });

    if (!response.ok) {
      throw new SmsNotSentError(`Mailpit refused the SMS: ${String(response.status)}`);
    }

    return { outcome: 'SENT', provider: this.provider, reference: null };
  }
}
