import { describe, expect, it } from 'vitest';

import {
  appVersionsSchema,
  isVersionBelow,
  nativeAppHeader,
  parseNativeAppHeader,
} from './native-apps.js';

describe('the native app header', () => {
  it('names the app, its version and its platform', () => {
    expect(parseNativeAppHeader('business/1.2.0 (ios)')).toEqual({
      app: 'business',
      version: '1.2.0',
      platform: 'ios',
    });
    expect(parseNativeAppHeader('mobile/0.10.3 (android)')).toEqual({
      app: 'mobile',
      version: '0.10.3',
      platform: 'android',
    });
  });

  it('reads back what the apps write', () => {
    const client = { app: 'business', version: '2.0.11', platform: 'android' } as const;

    expect(parseNativeAppHeader(nativeAppHeader(client))).toEqual(client);
  });

  it('is nothing when absent, unknown or malformed, so a browser never reads as an app', () => {
    for (const value of [
      undefined,
      '',
      'dashboard/1.0.0 (ios)',
      'business/1.0 (ios)',
      'business/1.0.0 (web)',
      'business/1.0.0',
      ' business/1.0.0 (ios)',
      'business/1.0.0 (ios) extra',
      'business/99999.0.0 (ios)',
    ]) {
      expect(parseNativeAppHeader(value)).toBeNull();
    }
  });
});

describe('comparing versions', () => {
  it('compares each part as a number, not as text', () => {
    expect(isVersionBelow('0.9.0', '0.10.0')).toBe(true);
    expect(isVersionBelow('0.10.0', '0.9.0')).toBe(false);
    expect(isVersionBelow('1.2.3', '1.2.3')).toBe(false);
    expect(isVersionBelow('1.2.3', '1.2.4')).toBe(true);
    expect(isVersionBelow('2.0.0', '1.99.99')).toBe(false);
  });
});

describe('the minimum versions', () => {
  it('needs a store version for each app', () => {
    expect(appVersionsSchema.safeParse({ business: '0.1.0', mobile: '0.0.0' }).success).toBe(true);
    expect(appVersionsSchema.safeParse({ business: '0.1', mobile: '0.0.0' }).success).toBe(false);
    expect(appVersionsSchema.safeParse({ business: '0.1.0' }).success).toBe(false);
  });
});
