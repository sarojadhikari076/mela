import {
  postToGateway,
  readJson,
  SmsNotSentError,
  type OutgoingSms,
  type SmsGateway,
  type SmsResult,
} from './sms-gateway.js';

/** Sparrow's codes for a number it can't text. Doc 07, "Tickets by phone". */
const RECEIVER_REFUSED = new Set([1007, 1011]);

export type SparrowSettings = { url: string; token: string; from: string };

/**
 * Sparrow SMS, for Nepali mobiles (decision 448): far cheaper there than any international
 * gateway, and on Nepal's own routes. Its v2 API answers `200` for queued and gives no id.
 */
export class SparrowGateway implements SmsGateway {
  readonly provider = 'SPARROW';

  constructor(private readonly settings: SparrowSettings) {}

  async send({ to, text }: OutgoingSms): Promise<SmsResult> {
    const { url, token, from } = this.settings;
    const response = await postToGateway(url, {
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      // Sparrow takes the ten digits after Nepal's country code.
      body: new URLSearchParams({ token, from, to: to.slice('+977'.length), text }).toString(),
    });
    const answer = await readJson(response);

    if (response.ok) {
      return { outcome: 'SENT', provider: this.provider, reference: null };
    }

    const code = typeof answer.response_code === 'number' ? answer.response_code : null;
    const reason = typeof answer.response === 'string' ? answer.response : 'No reason given';

    if (code !== null && RECEIVER_REFUSED.has(code)) {
      return { outcome: 'REFUSED', provider: this.provider, reason };
    }

    throw new SmsNotSentError(
      `Sparrow refused the SMS: ${String(response.status)} ${String(code ?? '')} ${reason}`,
    );
  }
}
