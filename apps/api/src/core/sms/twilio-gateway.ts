import {
  postToGateway,
  readJson,
  SmsNotSentError,
  type OutgoingSms,
  type SmsGateway,
  type SmsResult,
} from './sms-gateway.js';

/**
 * Twilio's codes for a number it can't or won't text: invalid, unroutable, not able to take an
 * SMS, or blocked because its owner replied STOP. Anything else is Mela's to fix or to wait out,
 * such as `21408`, a country not enabled on the account. Doc 07, "Tickets by phone".
 */
const RECEIVER_REFUSED = new Set([21_211, 21_612, 21_614, 21_610]);

export type TwilioSettings = {
  /** `https://api.twilio.com`, or a stand-in in tests. */
  url: string;
  accountSid: string;
  authToken: string;
  /** A Messaging Service (`MG...`), a registered sender name, or a number. */
  from: string;
};

/**
 * Twilio, for every listed country but Nepal (decision 454), through its REST API rather than its
 * SDK: one form post, as Sparrow is, with basic auth.
 */
export class TwilioGateway implements SmsGateway {
  readonly provider = 'TWILIO';

  constructor(private readonly settings: TwilioSettings) {}

  async send({ to, text }: OutgoingSms): Promise<SmsResult> {
    const { url, accountSid, authToken, from } = this.settings;
    const sender: Record<string, string> = from.startsWith('MG')
      ? { MessagingServiceSid: from }
      : { From: from };
    const response = await postToGateway(
      `${url}/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
      {
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
        },
        body: new URLSearchParams({ To: to, Body: text, ...sender }).toString(),
      },
    );
    const answer = await readJson(response);

    if (response.ok) {
      const reference = typeof answer.sid === 'string' ? answer.sid : null;

      return { outcome: 'SENT', provider: this.provider, reference };
    }

    const code = typeof answer.code === 'number' ? answer.code : null;
    const reason = typeof answer.message === 'string' ? answer.message : 'No reason given';

    if (code !== null && RECEIVER_REFUSED.has(code)) {
      // Twilio's own words repeat the number, which must not reach a log or the row.
      return { outcome: 'REFUSED', provider: this.provider, reason: `Twilio ${String(code)}` };
    }

    throw new SmsNotSentError(
      `Twilio refused the SMS: ${String(response.status)} ${String(code ?? '')}`,
      { cause: reason.replaceAll(to, '<number>') },
    );
  }
}
