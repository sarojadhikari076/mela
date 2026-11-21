import { describe, expect, it } from 'vitest';

import { PUSH_RECIPIENTS, pushDataSchema, registerDeviceSchema } from './push.js';

describe('push to the apps (decision 1001)', () => {
  it('takes only an Expo token for a known app, platform and language', () => {
    const device = {
      app: 'business',
      platform: 'ios',
      pushToken: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]',
      language: 'ne',
    };

    expect(registerDeviceSchema.safeParse(device).success).toBe(true);
    expect(registerDeviceSchema.safeParse({ ...device, pushToken: 'apns:abcdef' }).success).toBe(
      false,
    );
    expect(registerDeviceSchema.safeParse({ ...device, app: 'web' }).success).toBe(false);
  });

  it('sends each push to the roles that can act on it', () => {
    expect(PUSH_RECIPIENTS.NEW_ENQUIRY).toContain('owner');
    expect(PUSH_RECIPIENTS.NEW_ENQUIRY).not.toContain('door_staff');
    expect(PUSH_RECIPIENTS.PAYMENT_DUE).toContain('finance');
    expect(PUSH_RECIPIENTS.MORNING_FUNCTIONS).toContain('door_staff');
  });

  it('carries only a path inside the app, never a link out', () => {
    const ids = {
      userId: '019a0000-0000-7000-8000-000000000002',
      organizationId: '019a0000-0000-7000-8000-000000000001',
    };
    const takes = (path: string) => pushDataSchema.safeParse({ ...ids, path }).success;

    expect(takes('/booking/019a0000-0000-7000-8000-000000000003')).toBe(true);
    expect(takes('/functions')).toBe(true);
    expect(takes('https://evil.example/x')).toBe(false);
    expect(takes('//evil.example/x')).toBe(false);
    expect(takes('/booking/../settings')).toBe(false);
  });
});
