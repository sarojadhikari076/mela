import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { PrismaService } from '#core/database/prisma.service.js';

import { ACCOUNT_CONTACT_REQUESTED_TOPIC } from '../../src/modules/buyers/index.js';
import { SIGN_IN_CODE_REQUESTED_TOPIC } from '../../src/modules/identity/index.js';

import { anyAddress, DASHBOARD_ORIGIN, type Account } from './accounts.js';
import { fakeEmails } from './emails.js';
import type { FakeSms } from './fake-sms.js';
import { accountContactHandler, signInCodeHandler } from './handlers.js';

type AccountMobilesArgs = { app: () => INestApplication<App>; sms: () => FakeSms };

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

/**
 * An account and its mobiles, for ADR 0014's tests: signing in on the dashboard by a code texted
 * to a mobile, as a family does (decision 1123), proving another mobile from the account's
 * contacts (ADR 0012), and calling the API with the session alone (decision 1124).
 */
export class AccountMobiles {
  constructor(private readonly args: AccountMobilesArgs) {}

  private readonly http = () => request(this.args.app().getHttpServer());

  /** The newest row queued on `topic` for this mobile: files run side by side on one database. */
  private async queuedFor(topic: string, mobile: string) {
    const row = await this.args
      .app()
      .get(PrismaService)
      .outboxEvent.findFirstOrThrow({
        where: {
          topic,
          AND: [{ payload: { path: ['phone'], string_ends_with: mobile.slice(-7) } }],
        },
        orderBy: { id: 'desc' },
      });

    return row.payload;
  }

  private readonly textedCode = (mobile: string) => this.args.sms().codeFor(mobile) ?? '';

  /** Signs up, or in, on the dashboard by a code texted to a Nepali mobile. */
  signIn = async (mobile: string): Promise<Account> => {
    const post = (path: string, body: object) =>
      this.http()
        .post(`/v1/auth${path}`)
        .set('X-Forwarded-For', anyAddress())
        .set('Origin', DASHBOARD_ORIGIN)
        .send(body);
    const app = this.args.app();

    await post('/phone-number/send-otp', { phoneNumber: mobile, country: 'NP' }).expect(200);
    await signInCodeHandler(app, fakeEmails().sender, this.args.sms().sender).handle(
      await this.queuedFor(SIGN_IN_CODE_REQUESTED_TOPIC, mobile),
    );

    const signedIn = await post('/phone-number/verify', {
      phoneNumber: mobile,
      country: 'NP',
      code: this.textedCode(mobile),
    }).expect(200);
    const { user } = signedIn.body as { user: { id: string; email: string } };

    return {
      id: user.id,
      email: user.email,
      cookie: signedIn.headers['set-cookie'] as unknown as string[],
    };
  };

  /** Proves a Nepali mobile on the account from its contacts, as its account page does. */
  prove = async (account: Account, mobile: string): Promise<void> => {
    const app = this.args.app();

    await this.as(account)
      .send('post', '/account/contacts', { phone: mobile, country: 'NP' })
      .expect(202);
    await accountContactHandler(app, fakeEmails().sender, this.args.sms().sender).handle(
      await this.queuedFor(ACCOUNT_CONTACT_REQUESTED_TOPIC, mobile),
    );
    await this.as(account)
      .send('post', '/account/contacts/verify', {
        phone: mobile,
        country: 'NP',
        code: this.textedCode(mobile),
      })
      .expect(200);
  };

  /** The account's own calls under `/v1`, as the dashboard makes them: its cookie, no proof. */
  as = (account: Account) => {
    const send = (method: Method, path: string, body?: object) =>
      this.http()
        [method](`/v1${path}`)
        .set('Cookie', account.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .send(body);

    return { get: (path: string) => send('get', path), send };
  };
}
