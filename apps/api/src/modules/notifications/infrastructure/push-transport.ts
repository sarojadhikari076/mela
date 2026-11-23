import type { BuyerPushData, PushData } from '@mela/contracts';

/** One push to one phone, already in its reader's language, with what its tap opens. */
export type OutgoingPush = {
  to: string;
  title: string;
  body: string;
  data: PushData | BuyerPushData;
};

/** Which tokens no longer reach a phone, so their rows can go. */
export type PushOutcome = { deadTokens: string[] };

/**
 * Nothing was accepted, and trying again may work: Expo unreachable, or refusing the whole request.
 * Thrown so the outbox retries the event. It never carries a token or a push's words.
 */
export class PushNotSentError extends Error {
  override readonly name = 'PushNotSentError';
}

/** One way of delivering pushes: Expo's service, or Mailpit on a laptop and in tests. */
export abstract class PushTransport {
  abstract readonly name: 'EXPO' | 'MAILPIT';

  abstract send(pushes: OutgoingPush[]): Promise<PushOutcome>;
}
