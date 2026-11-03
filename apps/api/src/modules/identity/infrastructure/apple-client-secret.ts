import { createPrivateKey, sign } from 'node:crypto';

/** Apple refuses anything over six months. 180 days leaves a margin. */
export const APPLE_SECRET_LIFETIME_SECONDS = 180 * 24 * 60 * 60;

export type AppleSigningKey = {
  /** The Services ID, such as `com.ticketpulse.signin`. */
  clientId: string;
  teamId: string;
  keyId: string;
  /** The .p8 file's contents. Environment variables often carry its line breaks as `\n`. */
  privateKey: string;
};

const base64url = (value: string | Buffer) => Buffer.from(value).toString('base64url');

/**
 * Apple's client secret is a JWT signed with the team's key, not a fixed string. Node signs ES256
 * itself, so this needs no JWT library. `ieee-p1363` gives the raw signature JWTs expect.
 * https://developer.apple.com/documentation/accountorganizationaldatasharing/creating-a-client-secret
 */
export function appleClientSecret(
  { clientId, teamId, keyId, privateKey }: AppleSigningKey,
  now = Date.now(),
): string {
  const issuedAt = Math.floor(now / 1000);
  const header = base64url(JSON.stringify({ alg: 'ES256', kid: keyId, typ: 'JWT' }));
  const payload = base64url(
    JSON.stringify({
      iss: teamId,
      iat: issuedAt,
      exp: issuedAt + APPLE_SECRET_LIFETIME_SECONDS,
      aud: 'https://appleid.apple.com',
      sub: clientId,
    }),
  );
  const key = createPrivateKey(privateKey.replaceAll('\\n', '\n'));
  const signature = sign('sha256', Buffer.from(`${header}.${payload}`), {
    key,
    dsaEncoding: 'ieee-p1363',
  });

  return `${header}.${payload}.${base64url(signature)}`;
}
