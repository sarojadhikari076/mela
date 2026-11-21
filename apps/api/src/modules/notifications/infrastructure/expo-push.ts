import {
  PushNotSentError,
  PushTransport,
  type OutgoingPush,
  type PushOutcome,
} from './push-transport.js';

/** Expo takes up to a hundred messages in one request. */
const BATCH = 100;
const REQUEST_TIMEOUT_MS = 10_000;

export type ExpoSettings = { url: string; accessToken: string | undefined };

type Ticket = { status?: unknown; details?: { error?: unknown } };

function ticketsOf(body: unknown): Ticket[] {
  if (typeof body !== 'object' || body === null || !('data' in body) || !Array.isArray(body.data)) {
    return [];
  }

  return body.data as Ticket[];
}

/**
 * Expo's push service (doc 23; decision 977), which sends to Apple and Google in one call. A
 * ticket that says `DeviceNotRegistered` means the app was removed or its token replaced, so the
 * token is dropped; any other refusal of one message is left for Expo's receipts (doc 20).
 */
export class ExpoPush extends PushTransport {
  readonly name = 'EXPO';

  constructor(private readonly settings: ExpoSettings) {
    super();
  }

  async send(pushes: OutgoingPush[]): Promise<PushOutcome> {
    const deadTokens: string[] = [];

    for (let start = 0; start < pushes.length; start += BATCH) {
      const batch = pushes.slice(start, start + BATCH);
      const tickets = await this.post(batch);

      tickets.forEach((ticket, index) => {
        const push = batch[index];

        if (push && ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
          deadTokens.push(push.to);
        }
      });
    }

    return { deadTokens };
  }

  private async post(batch: OutgoingPush[]): Promise<Ticket[]> {
    const { url, accessToken } = this.settings;
    let response: Response;

    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          ...(accessToken && { authorization: `Bearer ${accessToken}` }),
        },
        body: JSON.stringify(
          batch.map(({ to, title, body, data }) => ({
            to,
            title,
            body,
            data,
            sound: 'default',
            priority: 'high',
            channelId: 'default',
          })),
        ),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new PushNotSentError('Expo’s push service could not be reached', { cause: error });
    }

    if (!response.ok) {
      throw new PushNotSentError(`Expo refused the pushes: ${String(response.status)}`);
    }

    return ticketsOf(await response.json().catch(() => null));
  }
}
