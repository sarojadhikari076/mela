/** One SMS, to a number already read as textable (`+9779812345678`). */
export type OutgoingSms = {
  to: string;
  text: string;
  /** What kind of SMS, such as `tickets`, for filtering in Mailpit. */
  tag: string;
};

/** Who a message went through, which its row records (decision 454). */
export const SMS_PROVIDERS = ['SPARROW', 'TWILIO', 'MAILPIT'] as const;

export type SmsProvider = (typeof SMS_PROVIDERS)[number];

/** `REFUSED` is final: the number can't be texted, so it is not retried. */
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

/** One way of texting, chosen by `SmsSender` for each number. */
export type SmsGateway = {
  readonly provider: SmsProvider;
  send: (sms: OutgoingSms) => Promise<SmsResult>;
};

const REQUEST_TIMEOUT_MS = 10_000;

type PostArgs = { headers: Record<string, string>; body: string };

/**
 * A request that never connected sent nothing, so it is `SmsNotSentError` and is retried. A
 * timeout is not: the gateway may have sent it, and the caller's row decides what happens.
 */
export async function postToGateway(url: string, init: PostArgs): Promise<Response> {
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

/** A gateway's JSON answer, or nothing when it sent none. */
export async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await response.json();

    return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
