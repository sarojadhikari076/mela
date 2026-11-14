import type { Logger } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';

/** What a problem is logged with: the error, if there is one, and the ids that place it. */
export type ProblemFields = { err?: unknown } & Record<string, unknown>;

type Tag = string | number | boolean;

const isTag = (value: unknown): value is Tag =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';

/**
 * A failure the code catches and moves past, which a person still has to hear about: a sweep that
 * skips a refund it can't settle, a payment reconciliation found that the webhook missed. Logged as
 * an error, as before, and sent to Sentry, which a caught error otherwise never reaches; only an
 * uncaught one in a request or a job's last attempt does (`ProblemDetailsFilter`,
 * `ReportingWorkerHost`).
 *
 * Only the plain values beside it go to Sentry, as tags, and logs never carry personal data (doc 11),
 * so neither does this. The message is fixed text, which is also what Sentry groups by.
 */
export function reportProblem(logger: Logger, fields: ProblemFields, message: string): void {
  logger.error(fields, message);

  const { err, ...context } = fields;
  const tags: Record<string, Tag> = {};

  for (const [key, value] of Object.entries(context)) {
    if (isTag(value)) {
      tags[key] = value;
    }
  }

  if (err instanceof Error) {
    Sentry.captureException(err, { tags, extra: { problem: message } });
    return;
  }

  Sentry.captureMessage(message, { level: 'error', tags });
}
