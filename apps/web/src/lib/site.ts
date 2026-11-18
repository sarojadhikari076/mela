import type { Language } from '@mela/contracts';

export const SITE_NAME = 'Mela';

export const SITE_DESCRIPTION =
  'Tickets for concerts, festivals and Nepali events in Nepal, the UK, Australia and beyond. All fees included.';

/** Each language as a share card names it, which Open Graph spells with an underscore. */
export const OPEN_GRAPH_LOCALE: Record<Language, string> = { en: 'en_GB', ne: 'ne_NP' };

/**
 * What every page's share card says about the site, whatever else the page says about itself. A
 * page that sets `openGraph` replaces its layout's whole rather than merging with it, so each one
 * spreads this into its own, or a shared link names neither the site nor its language.
 */
export function siteOpenGraph(language: Language) {
  return { siteName: SITE_NAME, type: 'website', locale: OPEN_GRAPH_LOCALE[language] } as const;
}

/** The storefront's own address, for links that leave the page, such as share cards. */
export function siteUrl(): string {
  return process.env.WEB_URL ?? 'http://localhost:3000';
}

/** Where organisers sign up and sign in. The dashboard is its own app on its own address. */
export function dashboardUrl(path: '/sign-up' | '/sign-in' = '/sign-up'): string {
  return `${process.env.DASHBOARD_URL ?? 'http://localhost:3001'}${path}`;
}
