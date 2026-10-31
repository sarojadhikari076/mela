/** Domain events on their way to consumers. Delivery is at least once, so consumers are idempotent. */
export const DOMAIN_EVENTS_QUEUE = 'domain-events';

export const OUTBOX_RELAY_QUEUE = 'outbox-relay';
export const OUTBOX_RELAY_SCHEDULER_ID = 'outbox-relay';
export const OUTBOX_RELAY_INTERVAL_MS = 5_000;
export const OUTBOX_BATCH_SIZE = 100;
