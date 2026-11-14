import { errorReportDataCollection } from '@mela/contracts';
import * as Sentry from '@sentry/nextjs';

type DataCollection = NonNullable<NonNullable<Parameters<typeof Sentry.init>[0]>['dataCollection']>;

/**
 * Next.js runs this once when the server starts. There is no edge runtime in this app, so none is
 * registered, and the init is inline rather than in a second module: one file is one thing to
 * resolve, and `instrumentation.ts` is the only file that would ever import it.
 *
 * Server-side only, by decision 301: the browser SDK would add about 35 KB to a bundle already
 * over doc 11's budget, and would need the content security policy opened to Sentry's ingest host.
 *
 * With no DSN it does nothing, which is how every local run behaves.
 */
export function register(): void {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || !process.env.SENTRY_DSN) {
    return;
  }

  // Doc 09: nothing about a person leaves the server. Sentry 11 collects it all unless told.
  const noPersonalData: Required<DataCollection> = errorReportDataCollection();

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    release: process.env.RELEASE ?? 'dev',
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? '0.1'),
    dataCollection: noPersonalData,
  });
}

/** Catches what a server component, a route handler or a server action throws. */
export const onRequestError = Sentry.captureRequestError;
