import { afterEach, describe, expect, it, vi } from 'vitest';

import type { EnvService } from '../config/env.service.js';

import { SmsNotSentError, SmsSender } from './sms-sender.js';

const BASE = {
  NODE_ENV: 'test',
  MAILPIT_URL: 'http://localhost:8025',
  EMAIL_FROM: 'hello@mela.test',
  SPARROW_SMS_URL: 'https://api.sparrowsms.com/v2/sms/',
  TWILIO_URL: 'https://api.twilio.com',
};

const SPARROW = { SPARROW_SMS_TOKEN: 'token-1', SPARROW_SMS_FROM: 'MELA' };
const TWILIO = {
  TWILIO_ACCOUNT_SID: 'AC123',
  TWILIO_AUTH_TOKEN: 'secret',
  TWILIO_FROM: 'MG456',
};

function sender(values: Record<string, string | undefined> = {}) {
  return new SmsSender({
    get: (key: string) => ({ ...BASE, ...values })[key],
  } as unknown as EnvService);
}

const NEPAL = { to: '+9779812345678', text: 'Mela: your tickets', tag: 'tickets' };
const UK = { ...NEPAL, to: '+447400123456' };

function stubFetch(response: Response) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);
}

function answer(status: number, body: object) {
  return new Response(JSON.stringify(body), { status });
}

function formOf(fetched: ReturnType<typeof stubFetch>) {
  const [url, init] = fetched.mock.calls[0] ?? [];

  return {
    url,
    headers: new Headers(init?.headers),
    body: new URLSearchParams(typeof init?.body === 'string' ? init.body : ''),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('SmsSender through Sparrow, for Nepal', () => {
  it('sends the ten-digit number, the sender and the text, over HTTPS', async () => {
    const fetched = stubFetch(answer(200, { count: 1, response_code: 200 }));

    await expect(sender({ ...SPARROW, ...TWILIO }).send(NEPAL)).resolves.toEqual({
      outcome: 'SENT',
      provider: 'SPARROW',
      reference: null,
    });

    const { url, body } = formOf(fetched);

    expect(url).toBe('https://api.sparrowsms.com/v2/sms/');
    expect(body.get('token')).toBe('token-1');
    expect(body.get('from')).toBe('MELA');
    expect(body.get('to')).toBe('9812345678');
    expect(body.get('text')).toBe('Mela: your tickets');
  });

  it('reads an invalid receiver as refused, so it is never retried', async () => {
    stubFetch(answer(403, { response_code: 1007, response: 'Invalid Receiver' }));

    await expect(sender(SPARROW).send(NEPAL)).resolves.toEqual({
      outcome: 'REFUSED',
      provider: 'SPARROW',
      reason: 'Invalid Receiver',
    });
  });

  it('throws for no credits, so the job tries again once someone tops up', async () => {
    stubFetch(answer(403, { response_code: 1012, response: 'No Credits Available' }));

    await expect(sender(SPARROW).send(NEPAL)).rejects.toBeInstanceOf(SmsNotSentError);
  });

  it('throws for its own setup, such as an address Sparrow does not know', async () => {
    stubFetch(answer(403, { response_code: 1001, response: 'Invalid IP Address' }));

    await expect(sender(SPARROW).send(NEPAL)).rejects.toThrow(/Invalid IP Address/);
  });

  it('never puts the number or the text in an error', async () => {
    stubFetch(answer(500, { response: 'oops' }));

    const error = await sender(SPARROW)
      .send(NEPAL)
      .catch((caught: unknown) => caught);

    expect(String(error)).not.toContain('9812345678');
    expect(String(error)).not.toContain('your tickets');
  });
});

describe('SmsSender through Twilio, for the rest', () => {
  it('posts the number, the text and the Messaging Service, with basic auth', async () => {
    const fetched = stubFetch(answer(201, { sid: 'SM789', status: 'queued' }));

    await expect(sender({ ...SPARROW, ...TWILIO }).send(UK)).resolves.toEqual({
      outcome: 'SENT',
      provider: 'TWILIO',
      reference: 'SM789',
    });

    const { url, headers, body } = formOf(fetched);

    expect(url).toBe('https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json');
    expect(headers.get('authorization')).toBe(
      `Basic ${Buffer.from('AC123:secret').toString('base64')}`,
    );
    expect(body.get('To')).toBe('+447400123456');
    expect(body.get('Body')).toBe('Mela: your tickets');
    expect(body.get('MessagingServiceSid')).toBe('MG456');
    expect(body.has('From')).toBe(false);
  });

  it('sends from a sender name when that is what is set', async () => {
    const fetched = stubFetch(answer(201, { sid: 'SM1' }));

    await sender({ ...TWILIO, TWILIO_FROM: 'Mela' }).send(UK);

    expect(formOf(fetched).body.get('From')).toBe('Mela');
  });

  it.each([21_211, 21_612, 21_614, 21_610])(
    'reads %i as a number it will not text, refused for good, without the number',
    async (code) => {
      stubFetch(answer(400, { code, message: `The 'To' number +447400123456 is not valid` }));

      const result = await sender(TWILIO).send(UK);

      expect(result).toEqual({ outcome: 'REFUSED', provider: 'TWILIO', reason: `Twilio ${code}` });
    },
  );

  it.each([
    [400, 21_408],
    [401, 20_003],
    [429, 20_429],
    [503, null],
  ])('throws for %i %s, which is Mela’s to fix or wait out', async (status, code) => {
    stubFetch(answer(status, { code, message: 'Permission to send to +447400123456 denied' }));

    const error = await sender(TWILIO)
      .send(UK)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(SmsNotSentError);
    expect(String(error)).not.toContain('7400123456');
    expect(JSON.stringify((error as Error).cause)).not.toContain('7400123456');
  });
});

describe('SmsSender choosing a gateway', () => {
  it('delivers to Mailpit locally for a country whose gateway has no credentials', async () => {
    const fetched = stubFetch(new Response('{}', { status: 200 }));

    await expect(sender(SPARROW).send(UK)).resolves.toMatchObject({
      outcome: 'SENT',
      provider: 'MAILPIT',
    });

    const [url, init] = fetched.mock.calls[0] ?? [];
    const body = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as {
      To: { Email: string }[];
      Text: string;
    };

    expect(url).toBe('http://localhost:8025/api/v1/send');
    expect(body.To[0]?.Email).toBe('447400123456@sms.localhost');
    expect(body.Text).toBe('Mela: your tickets');
  });

  it('refuses a number in a country it does not text, without asking anyone', async () => {
    const fetched = stubFetch(answer(201, {}));

    await expect(
      sender({ ...SPARROW, ...TWILIO }).send({ ...NEPAL, to: '+919812345678' }),
    ).resolves.toMatchObject({ outcome: 'REFUSED' });
    expect(fetched).not.toHaveBeenCalled();
  });

  it('offers every country locally, and on a deployment only those with a gateway', () => {
    expect(sender().countries).toEqual(['NP', 'GB', 'IE', 'US', 'CA', 'AU', 'NZ']);
    expect(sender({ NODE_ENV: 'production' }).countries).toEqual([]);
    expect(sender({ NODE_ENV: 'production', ...SPARROW }).countries).toEqual(['NP']);
    expect(sender({ NODE_ENV: 'production', ...TWILIO }).countries).toEqual([
      'GB',
      'IE',
      'US',
      'CA',
      'AU',
      'NZ',
    ]);
  });

  it('says who a number would go through, and whether it can be texted at all', () => {
    const deployed = sender({ NODE_ENV: 'production', ...TWILIO });

    expect(deployed.providerFor(UK.to)).toBe('TWILIO');
    expect(deployed.canText(UK.to)).toBe(true);
    expect(deployed.canText(NEPAL.to)).toBe(false);
    expect(deployed.providerFor(NEPAL.to)).toBeNull();
  });
});
