import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import type { EnvService } from '../config/env.service.js';

import { OriginGuard } from './origin.guard.js';

const URLS: Record<string, string> = {
  WEB_URL: 'https://melatickets.com',
  DASHBOARD_URL: 'https://app.melatickets.com',
  DOOR_URL: 'https://door.melatickets.com',
};

const guard = new OriginGuard({ get: (key: string) => URLS[key] } as unknown as EnvService);

type Sent = { method?: string; cookie?: string; origin?: string; app?: string };

function canSend({ method = 'POST', cookie = 'session=1', origin, app }: Sent): boolean {
  const headers = {
    ...(cookie && { cookie }),
    ...(origin && { origin }),
    ...(app && { 'x-mela-app': app }),
  };
  const context = {
    switchToHttp: () => ({ getRequest: () => ({ method, headers }) }),
  } as unknown as ExecutionContext;

  try {
    return guard.canActivate(context);
  } catch (error) {
    if (error instanceof ForbiddenException) {
      return false;
    }

    throw error;
  }
}

describe('the origin guard', () => {
  it("lets Mela's web apps change things with their session", () => {
    expect(canSend({ origin: 'https://app.melatickets.com' })).toBe(true);
    expect(canSend({ origin: 'https://door.melatickets.com' })).toBe(true);
  });

  it('refuses a change carrying a session from any other site', () => {
    expect(canSend({ origin: 'https://evil.example' })).toBe(false);
    expect(canSend({ origin: 'null' })).toBe(false);
  });

  it('refuses a change carrying a session with no origin and no app', () => {
    expect(canSend({})).toBe(false);
  });

  it("lets Mela's native apps change things with their session (decision 975)", () => {
    expect(canSend({ app: 'business/0.1.0 (ios)' })).toBe(true);
    expect(canSend({ app: 'mobile/2.3.4 (android)' })).toBe(true);
  });

  it('refuses an app header that is malformed or names no Mela app', () => {
    expect(canSend({ app: 'business' })).toBe(false);
    expect(canSend({ app: 'dashboard/1.0.0 (ios)' })).toBe(false);
  });

  it("never lets an app header excuse another site's origin", () => {
    expect(canSend({ origin: 'https://evil.example', app: 'business/0.1.0 (ios)' })).toBe(false);
  });

  it('lets reads and requests without a session through, as before', () => {
    expect(canSend({ method: 'GET', origin: 'https://evil.example' })).toBe(true);
    expect(canSend({ cookie: '', origin: 'https://evil.example' })).toBe(true);
  });
});
