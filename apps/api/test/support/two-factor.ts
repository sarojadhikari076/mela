import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { anyAddress, cookiesOf, DASHBOARD_ORIGIN, type Account } from './accounts.js';
import { secretFrom, totpCode } from './totp.js';

type Enrolment = { totpURI: string; backupCodes: string[] };

/**
 * Sets the authenticator app up for an account made by `createAccount`, as the dashboard's
 * security page does: no password, since nobody has one (ADR 0015), then a code from the app to
 * confirm it, which also passes this session's two-step.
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

  const response = await post('/two-factor/enable').send({}).expect(200);
  const { totpURI, backupCodes } = response.body as Enrolment;
  const secret = secretFrom(totpURI);

  // The session is replaced when the factor is confirmed, so the account carries the new one.
  const verified = await post('/two-factor/verify-totp')
    .send({ code: totpCode(secret) })
    .expect(200);

  account.cookie = cookiesOf(verified);

  return { secret, backupCodes };
}
