import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { anyAddress, DASHBOARD_ORIGIN, TEST_PASSWORD, type Account } from './accounts.js';
import { secretFrom, totpCode } from './totp.js';

type Enrolment = { totpURI: string; backupCodes: string[] };

/**
 * Turns two-step on for an account made by `createAccount`, as the dashboard's security page does:
 * the password, then a code from the authenticator app to confirm it.
 */
export async function enrolTwoFactor(
  app: INestApplication<App>,
  account: Account,
): Promise<{ secret: string; backupCodes: string[] }> {
  const post = (path: string) =>
    request(app.getHttpServer())
      .post(`/v1/auth${path}`)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('X-Forwarded-For', anyAddress())
      .set('Cookie', account.cookie);

  const response = await post('/two-factor/enable').send({ password: TEST_PASSWORD }).expect(200);
  const { totpURI, backupCodes } = response.body as Enrolment;
  const secret = secretFrom(totpURI);

  // The session is replaced when the factor is confirmed, so the account carries the new one.
  const verified = await post('/two-factor/verify-totp')
    .send({ code: totpCode(secret) })
    .expect(200);

  account.cookie = (verified.headers['set-cookie'] as unknown as string[] | undefined) ?? [];

  return { secret, backupCodes };
}
