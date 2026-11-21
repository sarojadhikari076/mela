import {
  androidAssetLinks,
  appleAppSiteAssociation,
  isAndroidCertFingerprint,
  isAppleTeamId,
} from '@mela/contracts';

/*
 * The files that let the dashboard's links open Mela Business (decision 1002). Each is read from
 * the host's settings as it's asked for, and is Not found until they're set (M0): an app that
 * can't verify a link leaves it to the browser, which is right while no build exists.
 */

const CACHE = { 'cache-control': 'public, max-age=3600' };

const notFound = () => new Response(null, { status: 404 });

/** `APPLE_TEAM_ID`, the team the app is signed by, as Sign in with Apple uses it. */
export function appleAppSiteAssociationResponse(
  teamId = process.env.APPLE_TEAM_ID ?? '',
): Response {
  return isAppleTeamId(teamId)
    ? Response.json(appleAppSiteAssociation(teamId), { headers: CACHE })
    : notFound();
}

/** `ANDROID_CERT_FINGERPRINTS`, comma-separated: Play's signing key, and an upload key if wanted. */
export function assetLinksResponse(
  fingerprints = process.env.ANDROID_CERT_FINGERPRINTS ?? '',
): Response {
  const each = fingerprints
    .split(',')
    .map((fingerprint) => fingerprint.trim())
    .filter((fingerprint) => fingerprint !== '');

  return each.length > 0 && each.every(isAndroidCertFingerprint)
    ? Response.json(androidAssetLinks(each), { headers: CACHE })
    : notFound();
}
