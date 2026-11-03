/** Stripe can only register a public domain, so wallets wait for one with HTTPS. */
const UNREGISTRABLE = /^(localhost|127\.0\.0\.1|\[::1\])$|\.(localhost|test|local)$/;

/** The configured domain, or the storefront's host. Null on a machine Stripe can't reach. */
export function walletDomain(webUrl: string, configured?: string): string | null {
  const domain = (configured ?? new URL(webUrl).hostname).toLowerCase();

  return UNREGISTRABLE.test(domain) ? null : domain;
}
