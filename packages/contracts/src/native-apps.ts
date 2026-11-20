import { z } from 'zod';

/** The native apps (doc 23): Mela Business for staff, and Mela for buyers and families. */
export const NATIVE_APPS = ['business', 'mobile'] as const;
export type NativeApp = (typeof NATIVE_APPS)[number];

/**
 * Each app's store id, the bundle id on iOS and the package on Android. It can never change once
 * an app is published (decision 979). Apple's native sign-in names it as its token's audience.
 */
export const NATIVE_APP_IDS = {
  business: 'com.melatickets.business',
  mobile: 'com.melatickets.app',
} as const satisfies Record<NativeApp, string>;

/** Each app's link scheme, which Better Auth trusts as an origin and returns sign-ins to. */
export const NATIVE_APP_SCHEMES = {
  business: 'melabusiness',
  mobile: 'mela',
} as const satisfies Record<NativeApp, string>;

export const NATIVE_PLATFORMS = ['ios', 'android'] as const;
export type NativePlatform = (typeof NATIVE_PLATFORMS)[number];

/**
 * Sent by the apps on every request, as `business/1.2.0 (ios)` (decision 975). The API logs it and
 * knows by it that a request without an `Origin` came from an app: a browser can't send it to the
 * API from another site, because a custom header needs a preflight that CORS refuses.
 */
export const NATIVE_APP_HEADER = 'x-mela-app';

/** A version as the stores number them: three whole numbers. */
const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;

export const appVersionSchema = z.string().regex(VERSION);

export type NativeAppClient = { app: NativeApp; version: string; platform: NativePlatform };

const HEADER = /^(business|mobile)\/(\d{1,4}\.\d{1,4}\.\d{1,4}) \((ios|android)\)$/;

export function nativeAppHeader({ app, version, platform }: NativeAppClient): string {
  return `${app}/${version} (${platform})`;
}

/** The app a request came from, or null for anything that isn't exactly one of Mela's apps. */
export function parseNativeAppHeader(value: string | undefined): NativeAppClient | null {
  const match = HEADER.exec(value ?? '');

  if (match === null) {
    return null;
  }

  const [, app, version, platform] = match;

  return { app: app as NativeApp, version: version ?? '', platform: platform as NativePlatform };
}

const parts = (version: string) => version.split('.').map(Number);

/** Whether `version` is older than `minimum`, part by part, as numbers. */
export function isVersionBelow(version: string, minimum: string): boolean {
  const [have, need] = [parts(version), parts(minimum)];

  for (let index = 0; index < need.length; index += 1) {
    const difference = (have[index] ?? 0) - (need[index] ?? 0);

    if (difference !== 0) {
      return difference < 0;
    }
  }

  return false;
}

/** The oldest version of each app the API still serves (a platform setting). */
export const appVersionsSchema = z.strictObject({
  business: appVersionSchema,
  mobile: appVersionSchema,
});

export type AppVersions = z.infer<typeof appVersionsSchema>;

/** `GET /v1/app-versions`: below its minimum, an app asks to be updated and does nothing else. */
export const appVersionsAnswerSchema = z.object({ minimum: appVersionsSchema });

export type AppVersionsAnswer = z.infer<typeof appVersionsAnswerSchema>;
