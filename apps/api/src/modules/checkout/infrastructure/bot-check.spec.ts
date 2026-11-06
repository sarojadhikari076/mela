import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

import type { EnvService } from '#core/config/env.service.js';

import { BotCheckFailedError } from '../domain/checkout-errors.js';

import { BotCheckService } from './bot-check.service.js';

/**
 * Doc 18's Phase 7, item 2. The property that matters most here is the **off** position: until
 * the owner has Cloudflare keys, every deployment runs without a secret, and a checkout must
 * behave exactly as it did before this code existed. The second is that a third party being
 * down does not stand between a buyer and a ticket.
 */
const withSecret = (secret: string | undefined) =>
  new BotCheckService({ get: () => secret } as unknown as EnvService);

const answer = (body: unknown, ok = true) =>
  ({ ok, json: () => Promise.resolve(body) }) as unknown as Response;

/** What was posted to Cloudflare, read as the form it is rather than stringified. */
function sentForm(fetching: MockInstance<typeof fetch>): URLSearchParams {
  const body = fetching.mock.calls[0]?.[1]?.body;

  return body instanceof URLSearchParams ? body : new URLSearchParams();
}

describe('the bot check', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('with no secret key, which is every deployment today', () => {
    it('lets a checkout through with no token at all', async () => {
      const fetching = vi.spyOn(globalThis, 'fetch');

      await expect(
        withSecret(undefined).assertHuman(undefined, '1.2.3.4'),
      ).resolves.toBeUndefined();
      expect(fetching).not.toHaveBeenCalled();
    });

    it('says it is not required, so nothing asks a buyer to prove anything', () => {
      expect(withSecret(undefined).isRequired).toBe(false);
    });
  });

  describe('with a secret key', () => {
    it('is required, which is what makes the storefront show its widget', () => {
      expect(withSecret('secret').isRequired).toBe(true);
    });

    it('refuses a checkout that brings no token', async () => {
      await expect(withSecret('secret').assertHuman(undefined, '1.2.3.4')).rejects.toBeInstanceOf(
        BotCheckFailedError,
      );
    });

    it('refuses a token Cloudflare will not vouch for', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        answer({ success: false, 'error-codes': ['invalid-input-response'] }),
      );

      await expect(withSecret('secret').assertHuman('spent', '1.2.3.4')).rejects.toBeInstanceOf(
        BotCheckFailedError,
      );
    });

    it('lets a vouched token through, and sends the address with it', async () => {
      const fetching = vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer({ success: true }));

      await expect(withSecret('secret').assertHuman('good', '1.2.3.4')).resolves.toBeUndefined();

      const sent = sentForm(fetching);

      expect(sent.get('secret')).toBe('secret');
      expect(sent.get('response')).toBe('good');
      expect(sent.get('remoteip')).toBe('1.2.3.4');
    });

    it('leaves the address out when the API does not know it', async () => {
      const fetching = vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer({ success: true }));

      await withSecret('secret').assertHuman('good', '');

      expect(sentForm(fetching).has('remoteip')).toBe(false);
    });

    it('lets the buyer through when Cloudflare cannot be reached', async () => {
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network'));

      await expect(withSecret('secret').assertHuman('good', '1.2.3.4')).resolves.toBeUndefined();
    });

    it('lets the buyer through when Cloudflare answers something unexpected', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer({ nothing: 'useful' }));

      await expect(withSecret('secret').assertHuman('good', '1.2.3.4')).resolves.toBeUndefined();
    });
  });
});
