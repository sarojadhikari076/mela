import * as Sentry from '@sentry/nestjs';

/**
 * Sentry has to start before anything it instruments, so this is the first import in both entry
 * points and reads `process.env` directly: Nest, and so `EnvService`, doesn't exist yet.
 *
 * With no DSN it does nothing, which is how every local run and every test behaves.
 */
if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV ?? 'development',
    release: process.env.RELEASE ?? 'dev',
    // Traces are sampled, because every request would cost more than it tells us.
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? '0.1'),
    // Doc 09: no personal data leaves the service. Sentry 11 sends none unless asked, so there is
    // nothing to switch off here, and nothing may switch it on.
  });
}
