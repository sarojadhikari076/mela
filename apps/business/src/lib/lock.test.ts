import { describe, expect, it } from '@jest/globals';
import { AuthenticationType, SecurityLevel } from 'expo-local-authentication';

import { isLockDue, LOCK_AFTER_MS, lockMethodOf } from './lock';

const NOW = 1_800_000_000_000;

describe('whether the app asks again as it comes back', () => {
  it('does after five minutes away', () => {
    expect(isLockDue(NOW - LOCK_AFTER_MS, NOW)).toBe(true);
  });

  it('does not after less', () => {
    expect(isLockDue(NOW - LOCK_AFTER_MS + 1000, NOW)).toBe(false);
  });

  it("does not when it never left, as when Face ID's own sheet covered it", () => {
    expect(isLockDue(null, NOW)).toBe(false);
  });
});

describe('how a phone would unlock the app', () => {
  const FACE = [AuthenticationType.FACIAL_RECOGNITION];
  const FINGER = [AuthenticationType.FINGERPRINT];

  it('is Face ID on an iPhone with a face enrolled', () => {
    expect(lockMethodOf(SecurityLevel.BIOMETRIC_STRONG, FACE, 'ios')).toBe('faceId');
  });

  it('is Touch ID on an iPhone with a finger enrolled', () => {
    expect(lockMethodOf(SecurityLevel.BIOMETRIC_STRONG, FINGER, 'ios')).toBe('touchId');
  });

  it('is a fingerprint on Android, ahead of a weaker face unlock', () => {
    expect(lockMethodOf(SecurityLevel.BIOMETRIC_WEAK, [...FACE, ...FINGER], 'android')).toBe(
      'fingerprint',
    );
  });

  it('is face unlock on an Android phone with only that', () => {
    expect(lockMethodOf(SecurityLevel.BIOMETRIC_WEAK, FACE, 'android')).toBe('face');
  });

  it("is the phone's passcode when it has no face or finger enrolled", () => {
    expect(lockMethodOf(SecurityLevel.SECRET, FACE, 'ios')).toBe('passcode');
  });

  it('is nothing on a phone with no screen lock, so the app lock is never offered', () => {
    expect(lockMethodOf(SecurityLevel.NONE, FACE, 'ios')).toBeNull();
  });
});
