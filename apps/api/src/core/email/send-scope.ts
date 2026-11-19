import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';

type SendScope = { name: string; sent: Map<string, number> };

const scope = new AsyncLocalStorage<SendScope>();

/**
 * Runs a job's work so that each email it sends has an idempotency key of its own (decision 810),
 * made from the job's name and which email it is: its kind, its recipient and how many of those
 * came before it. A job retried after some of its emails went sends them again under the same
 * keys, and Resend drops them, so a team notice can't repeat for the people it already reached.
 * `name` must be the same on every attempt of the job and differ from every other job's.
 */
export function withSendScope<T>(name: string, work: () => Promise<T>): Promise<T> {
  return scope.run({ name, sent: new Map() }, work);
}

/**
 * The job sending, the same on each attempt, for a message that keeps its own once-only record,
 * such as an order's resent text (decision 812). None outside a job.
 */
export function sendScopeName(): string | undefined {
  return scope.getStore()?.name;
}

/** This email's key in the job sending it, or none outside a job, where nothing retries it. */
export function scopedIdempotencyKey(to: string, tag: string | undefined): string | undefined {
  const current = scope.getStore();

  if (!current) {
    return undefined;
  }

  const which = `${tag ?? ''}\n${to.trim().toLowerCase()}`;
  const count = (current.sent.get(which) ?? 0) + 1;

  current.sent.set(which, count);

  return createHash('sha256')
    .update(`${current.name}\n${which}\n${String(count)}`)
    .digest('hex');
}
