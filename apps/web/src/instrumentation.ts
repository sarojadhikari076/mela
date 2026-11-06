import * as Sentry from '@sentry/nextjs';

/** Next.js runs this once at server start. There is no edge runtime here, so none is registered. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config.js');
  }
}

/** Catches what a server component, a route handler or a server action throws. */
export const onRequestError = Sentry.captureRequestError;
