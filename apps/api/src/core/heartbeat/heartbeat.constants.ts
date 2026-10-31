export const HEARTBEAT_QUEUE = 'heartbeat';
export const HEARTBEAT_SCHEDULER_ID = 'worker-heartbeat';
export const HEARTBEAT_KEY = 'worker:heartbeat';
export const HEARTBEAT_INTERVAL_MS = 15_000;

/** A missed beat or two is normal during a deploy, so the key outlives several intervals. */
export const HEARTBEAT_TTL_SECONDS = 60;
