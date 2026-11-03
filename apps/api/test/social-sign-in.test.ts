import type { INestApplication } from '@nestjs/common';
import { signInMethodsSchema } from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { DASHBOARD_ORIGIN } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

// Before the imports, because the environment is read as the app's modules load. Apple stays off,
// which is how every machine without an Apple developer account runs.
vi.hoisted(() => {
  process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
  process.env.GOOGLE_CLIENT_SECRET = 'test-google-secret';
});

describe('signing in with Google and Apple', () => {
  let app: INestApplication<App>;

  const http = () => request(app.getHttpServer());
  const social = (body: Record<string, unknown>) =>
    http().post('/v1/auth/sign-in/social').set('Origin', DASHBOARD_ORIGIN).send(body);

  beforeAll(async () => {
    app = await createHttpApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('says which providers are set up, with no session needed', async () => {
    const response = await http().get('/v1/sign-in-methods').expect(200);

    expect(signInMethodsSchema.parse(response.body)).toEqual({ google: true, apple: false });
  });

  it("sends the browser to Google, with the API's callback and a state", async () => {
    const response = await social({
      provider: 'google',
      callbackURL: `${DASHBOARD_ORIGIN}/`,
      errorCallbackURL: `${DASHBOARD_ORIGIN}/sign-in`,
    }).expect(200);
    const url = new URL((response.body as { url: string }).url);

    expect(url.origin).toBe('https://accounts.google.com');
    expect(url.searchParams.get('redirect_uri')).toBe(
      'http://localhost:4000/v1/auth/callback/google',
    );
    expect(url.searchParams.get('state')).toBeTruthy();
    // PKCE, so a stolen code is no use on its own.
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  });

  it("won't send anyone back to a site of someone else's", async () => {
    await social({ provider: 'google', callbackURL: 'https://evil.example.com/' }).expect(403);
  });

  it("refuses Apple when it isn't set up", async () => {
    const response = await social({ provider: 'apple', callbackURL: `${DASHBOARD_ORIGIN}/` });

    expect(response.status).toBeGreaterThanOrEqual(400);
  });

  it('turns away a Google callback that has no matching state', async () => {
    const response = await http().get('/v1/auth/callback/google?code=stolen&state=made-up');

    expect(response.status).toBe(302);
    expect(response.headers.location).toContain('error=');
  });
});
