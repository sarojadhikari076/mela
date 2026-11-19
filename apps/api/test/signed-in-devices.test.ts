import { problemSchema, signedInDeviceListSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { anyAddress, createAccount, DASHBOARD_ORIGIN, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

/**
 * Account › Security's signed-in devices (decision 843): a person sees and ends their own
 * sessions, and nobody else's, and no session's token ever reaches the page.
 */
const PASSWORD = 'correct-horse-battery-staple';
const PHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const LAPTOP =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';

let app: INestApplication<App>;

beforeAll(async () => {
  app = await createHttpApp();
});

afterAll(async () => {
  await app.close();
});

/** Another sign-in to the same account, as a second device would, with its own cookie. */
async function signInOn(account: Account, userAgent: string): Promise<string[]> {
  const response = await request(app.getHttpServer())
    .post('/v1/auth/sign-in/email')
    .set('X-Forwarded-For', anyAddress())
    .set('Origin', DASHBOARD_ORIGIN)
    .set('User-Agent', userAgent)
    .send({ email: account.email, password: PASSWORD })
    .expect(200);

  return response.headers['set-cookie'] as unknown as string[];
}

const list = (cookie: string[]) =>
  request(app.getHttpServer()).get('/v1/me/sessions').set('Cookie', cookie);

const revoke = (cookie: string[], sessionId: string) =>
  request(app.getHttpServer())
    .delete(`/v1/me/sessions/${sessionId}`)
    .set('Cookie', cookie)
    .set('Origin', DASHBOARD_ORIGIN);

const devicesOf = async (cookie: string[]) =>
  signedInDeviceListSchema.parse((await list(cookie).expect(200)).body).items;

describe('signed-in devices', () => {
  it('lists your own sessions, marks this one, and names each device without its token', async () => {
    const person = await createAccount(app);
    const phone = await signInOn(person, PHONE);

    const response = await list(phone).expect(200);
    const devices = signedInDeviceListSchema.parse(response.body).items;

    expect(devices).toHaveLength(2);
    expect(devices.filter(({ isCurrent }) => isCurrent)).toEqual([
      expect.objectContaining({ browser: 'Safari', os: 'iOS', kind: 'phone' }),
    ]);
    // Only an id goes to the page: a token in the browser would outlive revoking the session.
    expect(JSON.stringify(response.body)).not.toMatch(/token/i);
  });

  it('never shows another person’s sessions, and refuses to end one by its id', async () => {
    const person = await createAccount(app);
    const stranger = await createAccount(app);
    const strangersLaptop = await signInOn(stranger, LAPTOP);
    const [theirs] = (await devicesOf(strangersLaptop)).filter(({ isCurrent }) => isCurrent);

    expect((await devicesOf(person.cookie)).map(({ id }) => id)).not.toContain(theirs?.id);

    const refused = await revoke(person.cookie, theirs?.id ?? '').expect(404);

    expect(problemSchema.parse(refused.body).code).toBe('SESSION_NOT_FOUND');
    // Their laptop is still signed in.
    await request(app.getHttpServer()).get('/v1/me').set('Cookie', strangersLaptop).expect(200);
  });

  it('ends one of your other sessions, which signs that device out', async () => {
    const person = await createAccount(app);
    const laptop = await signInOn(person, LAPTOP);
    const other = (await devicesOf(person.cookie)).find(({ isCurrent }) => !isCurrent);

    await revoke(person.cookie, other?.id ?? '').expect(204);

    await request(app.getHttpServer()).get('/v1/me').set('Cookie', laptop).expect(401);
    expect(await devicesOf(person.cookie)).toHaveLength(1);
  });

  it('keeps this session out of reach, since Sign out ends it', async () => {
    const person = await createAccount(app);
    const [current] = await devicesOf(person.cookie);
    const refused = await revoke(person.cookie, current?.id ?? '').expect(409);

    expect(problemSchema.parse(refused.body).code).toBe('CURRENT_SESSION');
    await request(app.getHttpServer()).get('/v1/me').set('Cookie', person.cookie).expect(200);
  });

  it('answers an id that is no session as not found', async () => {
    const person = await createAccount(app);

    await revoke(person.cookie, 'not-a-session').expect(404);
    await revoke(person.cookie, '01900000-0000-7000-8000-000000000000').expect(404);
  });

  it('signs out everywhere else through Better Auth, keeping this device', async () => {
    const person = await createAccount(app);
    const laptop = await signInOn(person, LAPTOP);

    await request(app.getHttpServer())
      .post('/v1/auth/revoke-other-sessions')
      .set('Cookie', person.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send({})
      .expect(200);

    await request(app.getHttpServer()).get('/v1/me').set('Cookie', laptop).expect(401);
    expect(await devicesOf(person.cookie)).toEqual([expect.objectContaining({ isCurrent: true })]);
  });

  it('is closed to anyone signed out', async () => {
    await request(app.getHttpServer()).get('/v1/me/sessions').expect(401);
    await request(app.getHttpServer())
      .delete('/v1/me/sessions/01900000-0000-7000-8000-000000000000')
      .set('Origin', DASHBOARD_ORIGIN)
      .expect(401);
  });
});
