/**
 * The guard that makes the rest of the seed safe to write the way it is written. It writes people
 * and rows directly, skipping sign-up's rules, and it assumes it may rewrite rows, so it must
 * never reach a real database. Doc 05.
 */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export function assertLocalDevelopment(databaseUrl: string | undefined): string {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error(`The seed only runs in development, not "${String(process.env.NODE_ENV)}"`);
  }

  if (!databaseUrl || !LOCAL_HOSTS.has(new URL(databaseUrl).hostname)) {
    throw new Error('The seed only runs against a local database');
  }

  if (!LOCAL_HOSTS.has(new URL(process.env.STORAGE_ENDPOINT ?? 'http://missing').hostname)) {
    throw new Error('The seed only runs against local storage');
  }

  return databaseUrl;
}
