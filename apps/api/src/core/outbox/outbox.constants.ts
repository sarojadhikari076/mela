/** Domain events on their way to consumers. Delivery is at least once, so consumers are idempotent. */
export const DOMAIN_EVENTS_QUEUE = 'domain-events';

export const OUTBOX_RELAY_QUEUE = 'outbox-relay';
export const OUTBOX_RELAY_SCHEDULER_ID = 'outbox-relay';
export const OUTBOX_RELAY_INTERVAL_MS = 5_000;
export const OUTBOX_BATCH_SIZE = 100;

/**
 * How many domain events one worker process handles at once. BullMQ's default is 1, which makes
 * this queue strictly serial — and it is the queue a buyer waits on, because issuing tickets and
 * sending the confirmation are consumers of it.
 *
 * The arithmetic: the relay enqueues up to `OUTBOX_BATCH_SIZE` rows every
 * `OUTBOX_RELAY_INTERVAL_MS`, so it can offer 20 jobs a second. A job is a database write and
 * usually an email, 150-300ms, so one at a time drains 3 to 7 a second and the queue grows for as
 * long as an on-sale lasts. Ten drains 33 to 66 a second, which stays ahead of the relay with room
 * for a slow send.
 *
 * Safe at this width because delivery is already at least once and every consumer is idempotent,
 * and because the two handlers that need a tenant open their own `cls.run()` scope rather than
 * sharing one. A rate limiter on the queue would be the wrong tool: most jobs are email, but
 * ticket issuing shares the queue and a buyer should not queue behind a mailing. Resend answering
 * 429 throws, which is already a retry with backoff.
 */
export const DOMAIN_EVENTS_CONCURRENCY = 10;
