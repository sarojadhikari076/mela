import * as Sentry from '@sentry/nextjs';

/**
 * Server-side only, by decision: the browser SDK would add about 35 KB to a bundle already over
 * doc 11's budget, and would need the content security policy opened to Sentry's ingest host.
 * Server components, route handlers and server actions are where an error costs a sale.
 *
 * With no DSN it does nothing, which is how every local run behaves.
 */
if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    release: process.env.RELEASE ?? 'dev',
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? '0.1'),
  });
}
