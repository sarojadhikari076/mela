import { isAndroidCertFingerprint, isAppleTeamId } from '@mela/contracts';

/*
 * The files that let a site's links open its app (decisions 1002, 1040): the dashboard's for Mela
 * Business, the storefront's for Mela. Each is read from the host's settings as it's asked for,
 * and is Not found until they're set (M0): an app that can't verify a link leaves it to the
 * browser, which is right while no build exists.
 */

const CACHE = { 'cache-control': 'public, max-age=3600' };

const notFound = () => new Response(null, { status: 404 });

type AppLinkFiles = {
  /** Apple's file, for the team the app is signed by. */
  apple: (teamId: string) => unknown;
  /** Google's file, for each certificate the app is signed with. */
  android: (fingerprints: readonly string[]) => unknown;
};

/** The two responses for one site's app, each made only from settings that are really ones. */
export function appLinkResponses({ apple, android }: AppLinkFiles) {
  return {
    /** `APPLE_TEAM_ID`, the team the app is signed by, as Sign in with Apple uses it. */
    appleAppSiteAssociation: (teamId = process.env.APPLE_TEAM_ID ?? ''): Response =>
      isAppleTeamId(teamId) ? Response.json(apple(teamId), { headers: CACHE }) : notFound(),
    /** `ANDROID_CERT_FINGERPRINTS`, comma-separated: Play's signing key, and an upload key. */
    assetLinks: (fingerprints = process.env.ANDROID_CERT_FINGERPRINTS ?? ''): Response => {
      const each = fingerprints
        .split(',')
        .map((fingerprint) => fingerprint.trim())
        .filter((fingerprint) => fingerprint !== '');

      return each.length > 0 && each.every(isAndroidCertFingerprint)
        ? Response.json(android(each), { headers: CACHE })
        : notFound();
    },
  };
}
