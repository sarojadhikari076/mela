import Constants from 'expo-constants';

/**
 * The API, called directly at its own host (decision 975). A development build points it at the
 * machine running `pnpm dev` through `EXPO_PUBLIC_API_URL` in `apps/business/.env.development`,
 * which only a development build reads; a Release build keeps these defaults (decision 1084).
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://api.melatickets.com';

/** The dashboard, where someone new makes the account an invitation is for (decision 994). */
export const DASHBOARD_URL = process.env.EXPO_PUBLIC_DASHBOARD_URL ?? 'https://app.melatickets.com';

/** The storefront, where a family's own page lives (decision 1000). */
export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? 'https://melatickets.com';

/** This build's version, which retires every kept answer when it changes. */
export const APP_VERSION = Constants.expoConfig?.version ?? '0';
