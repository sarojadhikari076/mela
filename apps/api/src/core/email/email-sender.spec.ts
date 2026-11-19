import { afterEach, describe, expect, it, vi } from 'vitest';

import type { EnvService } from '../config/env.service.js';

import { EmailSender, type OutgoingEmail } from './email-sender.js';
import { withSendScope } from './send-scope.js';

const BASE = {
  WEB_URL: 'http://localhost:3000',
  DASHBOARD_URL: 'http://localhost:3001',
  MAILPIT_URL: 'http://localhost:8025',
  EMAIL_FROM: 'hello@mela.test',
  EMAIL_FROM_NAME: 'Mela',
};

function sender(values: Record<string, string | undefined>) {
  return new EmailSender({
    get: (key: string) => ({ ...BASE, ...values })[key],
  } as unknown as EnvService);
}

const email: OutgoingEmail = {
  to: 'buyer@example.com',
  subject: 'Your tickets',
  html: '<p>Here they are <img src="cid:logo" /></p>',
  text: 'Here they are',
  tag: 'order-confirmation',
  attachments: [
    { filename: 'ticket.pdf', content: 'cGRm', contentType: 'application/pdf' },
    { filename: 'logo.png', content: 'cG5n', contentType: 'image/png', contentId: 'logo' },
  ],
};

function stubFetch(response: Response) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);
}

const ok = () => new Response('{"id":"1"}', { status: 200 });

function sentBody(fetched: ReturnType<typeof stubFetch>) {
  const [, init] = fetched.mock.calls[0] ?? [];
  const body = typeof init?.body === 'string' ? init.body : '{}';

  return JSON.parse(body) as Record<string, unknown>;
}

describe('EmailSender', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('delivers to Mailpit when no Resend key is set', async () => {
    const fetched = stubFetch(ok());

    await sender({}).send(email);

    expect(fetched.mock.calls[0]?.[0]).toBe('http://localhost:8025/api/v1/send');
  });

  it('delivers to Resend when a key is set', async () => {
    const fetched = stubFetch(ok());

    await sender({ RESEND_API_KEY: 're_test_key' }).send(email);

    const [url, init] = fetched.mock.calls[0] ?? [];
    const headers = init?.headers as Record<string, string>;

    expect(url).toBe('https://api.resend.com/emails');
    expect(headers.authorization).toBe('Bearer re_test_key');
  });

  it('names the sender, so a buyer sees who the email is from', async () => {
    const fetched = stubFetch(ok());

    await sender({ RESEND_API_KEY: 're_test_key' }).send(email);

    expect(sentBody(fetched).from).toBe('Mela <hello@mela.test>');
  });

  it("sends an inline image's content id, so the logo shows instead of a broken image", async () => {
    const fetched = stubFetch(ok());

    await sender({ RESEND_API_KEY: 're_test_key' }).send(email);

    expect(sentBody(fetched).attachments).toEqual([
      { filename: 'ticket.pdf', content: 'cGRm', content_type: 'application/pdf' },
      { filename: 'logo.png', content: 'cG5n', content_type: 'image/png', content_id: 'logo' },
    ]);
  });

  it('tags the email, so one kind can be found among the rest', async () => {
    const fetched = stubFetch(ok());

    await sender({ RESEND_API_KEY: 're_test_key' }).send(email);

    expect(sentBody(fetched).tags).toEqual([{ name: 'kind', value: 'order-confirmation' }]);
  });

  it('sends a reply-to only when one is configured', async () => {
    const without = stubFetch(ok());

    await sender({ RESEND_API_KEY: 're_test_key' }).send(email);
    expect(sentBody(without)).not.toHaveProperty('reply_to');

    vi.restoreAllMocks();
    const withReplyTo = stubFetch(ok());

    await sender({ RESEND_API_KEY: 're_test_key', EMAIL_REPLY_TO: 'help@mela.test' }).send(email);
    expect(sentBody(withReplyTo).reply_to).toBe('help@mela.test');
  });

  it('throws with the refusal, so the job retries and the reason is in the log', async () => {
    stubFetch(new Response('{"message":"The domain is not verified"}', { status: 403 }));

    await expect(sender({ RESEND_API_KEY: 're_test_key' }).send(email)).rejects.toThrow(
      /403.*not verified/,
    );
  });
});

describe("an email's site", () => {
  it("names no accounts until they are set, and Mela's own once they are, https only", () => {
    expect(sender({}).site.social).toEqual([]);

    expect(
      sender({
        SOCIAL_INSTAGRAM: 'https://www.instagram.com/melatickets',
        SOCIAL_FACEBOOK: 'http://facebook.com/melatickets',
      }).site,
    ).toEqual({
      webUrl: 'http://localhost:3000',
      dashboardUrl: 'http://localhost:3001',
      social: [
        {
          network: 'instagram',
          name: 'Instagram',
          url: 'https://www.instagram.com/melatickets',
        },
      ],
    });
  });

  it("names an email sent inside a job, so Resend drops the job's retry (decision 810)", async () => {
    const fetched = stubFetch(ok());
    const resend = sender({ RESEND_API_KEY: 're_test' });

    await withSendScope('outbox-1/0', () => resend.send(email));
    await withSendScope('outbox-1/0', () => resend.send(email));

    const headers = fetched.mock.calls.map(
      ([, init]) => (init?.headers as Record<string, string>)['idempotency-key'],
    );

    expect(headers[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(headers[1]).toBe(headers[0]);
  });

  it("keeps a caller's own key over the job's", async () => {
    const fetched = stubFetch(ok());

    await withSendScope('outbox-1/0', () =>
      sender({ RESEND_API_KEY: 're_test' }).send({ ...email, idempotencyKey: 'refund-by-hand/1' }),
    );

    const [, init] = fetched.mock.calls[0] ?? [];

    expect((init?.headers as Record<string, string>)['idempotency-key']).toBe('refund-by-hand/1');
  });
});
