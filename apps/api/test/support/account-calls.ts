import type request from 'supertest';

import { DASHBOARD_ORIGIN, type Account } from './accounts.js';

type Http = () => ReturnType<typeof request>;

/** A signed-in account calling `/v1/account/*`, as the storefront and Mela do (ADR 0012). */
export function accountCalls(http: Http, account: Account) {
  return {
    get: (path: string) =>
      http()
        .get(`/v1/account${path}`)
        .set('Cookie', account.cookie)
        .set('Origin', DASHBOARD_ORIGIN),
    post: (path: string, body: object, headers: Record<string, string> = {}) =>
      http()
        .post(`/v1/account${path}`)
        .set('Cookie', account.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .set(headers)
        .send(body),
  };
}
