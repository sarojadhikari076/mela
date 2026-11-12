import { afterEach, describe, expect, it, vi } from 'vitest';

import type { EnvService } from '../config/env.service.js';

import { SmsNotSentError, SmsSender } from './sms-sender.js';

const BASE = {
  NODE_ENV: 'test',
  MAILPIT_URL: 'http://localhost:8025',
  EMAIL_FROM: 'hello@mela.test',
  SPARROW_SMS_URL: 'https://api.sparrowsms.com/v2/sms/',
};

const SPARROW = { SPARROW_SMS_TOKEN: 'token-1', SPARROW_SMS_FROM: 'MELA' };

function sender(values: Record<string, string | undefined> = {}) {
  return new SmsSender({
    get: (key: string) => ({ ...BASE, ...values })[key],
  } as unknown as EnvService);
}

const sms = { to: '+9779812345678', text: 'Mela: your tickets', tag: 'tickets' };

function stubFetch(response: Response) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);
}

function sparrowAnswer(status: number, body: object) {
  return new Response(JSON.stringify(body), { status });
}

describe('SmsSender', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends Sparrow the ten-digit number, the sender and the text, over HTTPS', async () => {
    const fetched = stubFetch(sparrowAnswer(200, { count: 1, response_code: 200 }));

    await expect(sender(SPARROW).send(sms)).resolves.toEqual({
      outcome: 'SENT',
      provider: 'SPARROW',
      reference: null,
    });

    const [url, init] = fetched.mock.calls[0] ?? [];
    const body = new URLSearchParams(typeof init?.body === 'string' ? init.body : '');

    expect(url).toBe('https://api.sparrowsms.com/v2/sms/');
    expect(body.get('token')).toBe('token-1');
    expect(body.get('from')).toBe('MELA');
    expect(body.get('to')).toBe('9812345678');
    expect(body.get('text')).toBe('Mela: your tickets');
  });

  it('reads an invalid receiver as refused, so it is never retried or charged', async () => {
    stubFetch(sparrowAnswer(403, { response_code: 1007, response: 'Invalid Receiver' }));

    await expect(sender(SPARROW).send(sms)).resolves.toEqual({
      outcome: 'REFUSED',
      provider: 'SPARROW',
      reason: 'Invalid Receiver',
    });
  });

  it('throws for no credits, so the job tries again once someone tops up', async () => {
    stubFetch(sparrowAnswer(403, { response_code: 1012, response: 'No Credits Available' }));

    await expect(sender(SPARROW).send(sms)).rejects.toBeInstanceOf(SmsNotSentError);
  });

  it('throws for its own setup, such as an address Sparrow does not know', async () => {
    stubFetch(sparrowAnswer(403, { response_code: 1001, response: 'Invalid IP Address' }));

    await expect(sender(SPARROW).send(sms)).rejects.toThrow(/Invalid IP Address/);
  });

  it('never puts the number or the text in an error', async () => {
    stubFetch(sparrowAnswer(500, { response: 'oops' }));

    const error = await sender(SPARROW)
      .send(sms)
      .catch((caught: unknown) => caught);

    expect(String(error)).not.toContain('9812345678');
    expect(String(error)).not.toContain('your tickets');
  });

  it('refuses a number that is not a Nepali mobile without asking Sparrow', async () => {
    const fetched = stubFetch(sparrowAnswer(200, {}));

    await expect(sender(SPARROW).send({ ...sms, to: '+447700900123' })).resolves.toMatchObject({
      outcome: 'REFUSED',
    });
    expect(fetched).not.toHaveBeenCalled();
  });

  it('delivers to Mailpit with no token, as an email to the number', async () => {
    const fetched = stubFetch(new Response('{}', { status: 200 }));

    await expect(sender().send(sms)).resolves.toMatchObject({
      outcome: 'SENT',
      provider: 'MAILPIT',
    });

    const [url, init] = fetched.mock.calls[0] ?? [];
    const body = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as {
      To: { Email: string }[];
      Text: string;
    };

    expect(url).toBe('http://localhost:8025/api/v1/send');
    expect(body.To[0]?.Email).toBe('9779812345678@sms.localhost');
    expect(body.Text).toBe('Mela: your tickets');
  });

  it('is available with a token, or locally, and never on a deployment without one', () => {
    expect(sender(SPARROW).isAvailable).toBe(true);
    expect(sender().isAvailable).toBe(true);
    expect(sender({ NODE_ENV: 'development' }).isAvailable).toBe(true);
    expect(sender({ NODE_ENV: 'production' }).isAvailable).toBe(false);
    expect(sender({ NODE_ENV: 'staging' }).isAvailable).toBe(false);
  });
});
