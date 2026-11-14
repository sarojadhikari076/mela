import { Logger } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { reportProblem } from './report-problem.js';

vi.mock('@sentry/nestjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));

describe('reportProblem', () => {
  const logger = new Logger('Test');

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('logs the problem and sends its error to Sentry with only its plain values as tags', () => {
    const logged = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const error = new Error('Stripe refused');

    reportProblem(
      logger,
      { err: error, refundId: 'r1', attempt: 2, payment: { reference: 'pi_1' } },
      'Refund sweep failed',
    );

    expect(logged).toHaveBeenCalledWith(
      { err: error, refundId: 'r1', attempt: 2, payment: { reference: 'pi_1' } },
      'Refund sweep failed',
    );
    expect(Sentry.captureException).toHaveBeenCalledWith(error, {
      tags: { refundId: 'r1', attempt: 2 },
      extra: { problem: 'Refund sweep failed' },
    });
  });

  it('sends the message itself when there is no error to send', () => {
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);

    reportProblem(logger, { checkoutId: 'c1' }, 'Reconciliation found a paid checkout');

    expect(Sentry.captureMessage).toHaveBeenCalledWith('Reconciliation found a paid checkout', {
      level: 'error',
      tags: { checkoutId: 'c1' },
    });
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });
});
