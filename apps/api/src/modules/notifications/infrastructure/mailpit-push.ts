import {
  PushNotSentError,
  PushTransport,
  type OutgoingPush,
  type PushOutcome,
} from './push-transport.js';

export type MailpitPushSettings = { url: string; from: string };

/**
 * On a laptop and in tests a push is an email to `<user id>@push.localhost` in Mailpit, tagged
 * `push`, as an SMS is, so the owner reads every push there and a test can find it.
 */
export class MailpitPush extends PushTransport {
  readonly name = 'MAILPIT';

  constructor(private readonly settings: MailpitPushSettings) {
    super();
  }

  async send(pushes: OutgoingPush[]): Promise<PushOutcome> {
    for (const { title, body, data } of pushes) {
      const response = await fetch(`${this.settings.url}/api/v1/send`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          From: { Email: this.settings.from, Name: 'Push' },
          To: [{ Email: `${data.userId}@push.localhost` }],
          Subject: title,
          Text: `${body}\n\nOpens ${data.path} in organisation ${data.organizationId}.`,
          Tags: ['push'],
        }),
      }).catch((error: unknown) => {
        throw new PushNotSentError('Mailpit could not be reached', { cause: error });
      });

      if (!response.ok) {
        throw new PushNotSentError(`Mailpit refused the push: ${String(response.status)}`);
      }
    }

    return { deadTokens: [] };
  }
}
