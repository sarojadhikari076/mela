import { AuthenticationType, SecurityLevel } from 'expo-local-authentication';

/** How long the app may be away before it asks again (decision 981). */
export const LOCK_AFTER_MS = 5 * 60 * 1000;

/** How the phone proves its owner, named as the phone names it. */
export type LockMethod = 'faceId' | 'touchId' | 'face' | 'fingerprint' | 'passcode';

/**
 * Whether the app asks again as it comes back to the front, having gone to the background at
 * `awaySince`. Face ID's own sheet only makes the app inactive, never backgrounded, so unlocking
 * can't lock it again.
 */
export function isLockDue(awaySince: number | null, now: number): boolean {
  return awaySince !== null && now - awaySince >= LOCK_AFTER_MS;
}

/**
 * How this phone would unlock the app (decision 990), or null with no screen lock at all, when the
 * lock isn't offered. A face or finger enrolled names it; without one the phone's passcode does,
 * which the system also falls back to after failed tries. On Android a fingerprint comes first,
 * as camera face unlock is often the weaker of the two.
 */
export function lockMethodOf(
  level: SecurityLevel,
  types: readonly AuthenticationType[],
  os: 'ios' | 'android',
): LockMethod | null {
  if (level === SecurityLevel.NONE) {
    return null;
  }

  const face =
    level !== SecurityLevel.SECRET && types.includes(AuthenticationType.FACIAL_RECOGNITION);
  const finger = level !== SecurityLevel.SECRET && types.includes(AuthenticationType.FINGERPRINT);

  if (os === 'ios') {
    return face ? 'faceId' : finger ? 'touchId' : 'passcode';
  }

  return finger ? 'fingerprint' : face ? 'face' : 'passcode';
}
