import { Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';

import { EnvService } from '../config/env.service.js';
import { DomainError } from '../errors/domain-error.js';
import { reportProblem } from '../errors/report-problem.js';

/** No token, or one Cloudflare won't vouch for. */
export class BotCheckFailedError extends DomainError {
  readonly code = 'BOT_CHECK_FAILED';
  readonly status = 403;
  readonly title = 'Finish the check first';
}

/**
 * Doc 07's "prove a buyer is a person" before an on-sale (decision 331), and that a blessing on a
 * family's page from abroad comes from a person (decision 961). In `core` since both use it.
 *
 * Open checkouts are already limited to three per device and ten per address (decision 308), and
 * requests to twenty a minute per address. Neither stops a script with rotating addresses from
 * hoarding capacity the moment tickets go on sale, which is the one attack that costs an organiser
 * a sold-out event and a buyer their ticket.
 *
 * **It is off until it has a key**, and that is the whole shape of this: with no
 * `TURNSTILE_SECRET_KEY` the API accepts a checkout with no token at all, and with one it
 * refuses any checkout whose token Cloudflare will not vouch for. So a deployment that has not
 * got keys yet is not broken by this existing, and the night before an on-sale is not the first
 * time anybody runs the code.
 *
 * Turnstile's verify endpoint is a form post and returns `{ success, error-codes }`. A token is
 * single-use and lasts five minutes, so a retried checkout needs a fresh one — which is why the
 * storefront resets its widget whenever a checkout fails.
 */
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

const verifySchema = z.object({
  success: z.boolean(),
  'error-codes': z.array(z.string()).optional(),
});

@Injectable()
export class BotCheckService {
  private readonly logger = new Logger(BotCheckService.name);

  constructor(private readonly env: EnvService) {}

  /** True when a secret key is configured, which is what makes the token required. */
  get isRequired(): boolean {
    return this.env.get('TURNSTILE_SECRET_KEY') !== undefined;
  }

  /**
   * Throws unless Cloudflare vouches for the token. Does nothing at all without a secret key.
   *
   * A network failure reaching Cloudflare **lets the buyer through**, deliberately: the check
   * exists to make hoarding expensive, not to stand between a paying customer and a ticket when
   * a third party is down. It is logged as an error so it is visible, and the per-device and
   * per-address limits still apply underneath.
   */
  async assertHuman(token: string | undefined, clientAddress: string): Promise<void> {
    const secret = this.env.get('TURNSTILE_SECRET_KEY');

    if (!secret) {
      return;
    }

    if (!token) {
      throw new BotCheckFailedError('Finish the “I’m not a robot” check and try again.');
    }

    const body = new URLSearchParams({ secret, response: token });

    if (clientAddress) {
      body.set('remoteip', clientAddress);
    }

    let answer;

    try {
      const response = await fetch(VERIFY_URL, {
        method: 'POST',
        body,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        signal: AbortSignal.timeout(5000),
      });

      answer = verifySchema.parse(await response.json());
    } catch (error) {
      reportProblem(
        this.logger,
        { err: error },
        'Could not reach Turnstile, so the request was let through',
      );

      return;
    }

    if (!answer.success) {
      this.logger.warn(`Turnstile refused a request: ${(answer['error-codes'] ?? []).join(', ')}`);

      throw new BotCheckFailedError('That check didn’t pass. Try again.');
    }
  }
}
