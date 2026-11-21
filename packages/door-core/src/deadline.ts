/**
 * Asks with a signal that aborts after `ms`, and stops the clock once it's answered, so no timer
 * outlives the request: a woken app's background task ends when its work does (decision 1007).
 * `AbortSignal.timeout` would do, but React Native's AbortController doesn't have it, and this
 * package runs on Hermes too (decision 1005).
 */
export async function withDeadline<Answer>(
  ms: number,
  ask: (signal: AbortSignal) => Promise<Answer>,
): Promise<Answer> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, ms);

  try {
    return await ask(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}
