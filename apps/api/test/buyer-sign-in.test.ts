import { accountContactListSchema, accountOrdersSchema } from '@mela/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { SIGN_IN_CODE_REQUESTED_TOPIC } from '../src/modules/identity/index.js';

import {
  addMember,
  anyAddress,
  createAccount,
  createOrganization,
  type Account,
} from './support/accounts.js';
import { fakeEmails } from './support/emails.js';
import { signInCodeHandler } from './support/handlers.js';
import { fromMela } from './support/native-app.js';
import { phoneSaleSteps, startPhoneSale, type PhoneSale } from './support/phone-sale.js';

/**
 * Decision 1034 and ADR 0015: anyone signs up and in with a code, by email or by text, from Mela or
 * the storefront, as ADR 0012 promised. Two-step waits for protected work, session by session
 * (`two-factor.test.ts`), and nothing a code reaches resets a password or moves an address.
 */
let phoneSale: PhoneSale;
let handler: ReturnType<typeof signInCodeHandler>;
const emails = fakeEmails();
const { saveDetails, newCheckout, pay, nextNumber, e164, paidByPhone } = phoneSaleSteps(
  () => phoneSale,
);

const auth = (path: string, body: object) =>
  fromMela(
    request(phoneSale.app.getHttpServer())
      .post(`/v1/auth${path}`)
      .set('X-Forwarded-For', anyAddress()),
  ).send(body);

const account = (cookie: string[], path: string) =>
  fromMela(request(phoneSale.app.getHttpServer()).get(`/v1/account${path}`)).set('Cookie', cookie);

/**
 * Sends the newest code queued for an address or a mobile as the worker would: by its contact, as
 * other files queue codes in the same database at the same time, each under its own app's secret.
 */
async function sendQueuedCode(field: 'email' | 'phone', value: string) {
  const row = await phoneSale.prisma.outboxEvent.findFirstOrThrow({
    where: { topic: SIGN_IN_CODE_REQUESTED_TOPIC, payload: { path: [field], equals: value } },
    orderBy: { id: 'desc' },
  });

  await handler.handle(row.payload);
}

async function emailedSignInCode(email: string): Promise<string> {
  await auth('/email-otp/send-verification-otp', { email, type: 'sign-in' }).expect(200);
  await sendQueuedCode('email', email);

  const sent = emails.sent.at(-1);

  expect(sent?.to).toBe(email);

  return /\b(\d{6})\b/.exec(sent?.subject ?? '')?.[1] ?? '';
}

async function textedSignInCode(phone: string): Promise<string> {
  await auth('/phone-number/send-otp', { phoneNumber: phone, country: 'NP' }).expect(200);
  await sendQueuedCode('phone', e164(phone));

  return phoneSale.sms.codeFor(phone, 'NP') ?? '';
}

const cookieOf = (response: request.Response) =>
  response.headers['set-cookie'] as unknown as string[];

const orderCodes = async (cookie: string[]) =>
  accountOrdersSchema
    .parse((await account(cookie, '/orders').expect(200)).body)
    .orders.map(({ code }) => code);

async function paidWithEmail(email: string) {
  const checkout = await newCheckout();

  await saveDetails(checkout, { phone: nextNumber(), phoneChannel: null, email }).expect(200);

  return pay(checkout);
}

beforeAll(async () => {
  phoneSale = await startPhoneSale();
  handler = signInCodeHandler(phoneSale.app, emails.sender, phoneSale.sms.sender);
});

beforeEach(() => {
  phoneSale.sms.reset();
  emails.reset();
});

afterAll(async () => {
  await phoneSale.app.close();
});

describe('signing in with an emailed code', () => {
  it('makes a buyer account that reaches the orders placed with the address', async () => {
    const email = `buyer-${String(Date.now())}@example.com`;
    const order = await paidWithEmail(email);

    const signedIn = await auth('/sign-in/email-otp', {
      email,
      otp: await emailedSignInCode(email),
      name: 'Asha Gurung',
    }).expect(200);

    expect(await orderCodes(cookieOf(signedIn))).toContain(order.code);
    expect(emails.sent.at(-1)?.subject).toMatch(/sign in/i);

    // A buyer agreed to no organiser terms, and gets no organiser's welcome.
    const user = await phoneSale.prisma.user.findUniqueOrThrow({ where: { email } });

    expect(user).toMatchObject({ name: 'Asha Gurung', emailVerified: true, termsVersion: null });
  });

  it('signs in to an existing account on no team, the same account each time', async () => {
    const buyer = await createAccount(phoneSale.app);

    const signedIn = await auth('/sign-in/email-otp', {
      email: buyer.email,
      otp: await emailedSignInCode(buyer.email),
    }).expect(200);

    expect((signedIn.body as { user: { id: string } }).user.id).toBe(buyer.id);
  });

  it('refuses a wrong code', async () => {
    const email = `wrong-${String(Date.now())}@example.com`;

    await emailedSignInCode(email);
    await auth('/sign-in/email-otp', { email, otp: '000000' }).expect(400);
  });
});

describe('a code signs anyone in, and never stands in for more', () => {
  async function signsInByCode(person: Account) {
    const signedIn = await auth('/sign-in/email-otp', {
      email: person.email,
      otp: await emailedSignInCode(person.email),
    }).expect(200);

    expect((signedIn.body as { user: { id: string } }).user.id).toBe(person.id);
    expect(cookieOf(signedIn).join(';')).toMatch(/session_token=[^;]/);
  }

  it('signs in a team member', async () => {
    const owner = await createAccount(phoneSale.app);
    const member = await createAccount(phoneSale.app);
    const organization = await createOrganization(phoneSale.app, owner);

    await addMember(phoneSale.app, organization.id, member, 'door_staff');

    await signsInByCode(owner);
    await signsInByCode(member);
  });

  it('signs in an account with two-step on, and one of Mela’s staff', async () => {
    const guarded = await createAccount(phoneSale.app);
    const staff = await createAccount(phoneSale.app);

    await phoneSale.prisma.user.update({
      where: { id: guarded.id },
      data: { twoFactorEnabled: true },
    });
    await phoneSale.prisma.user.update({
      where: { id: staff.id },
      data: { platformRole: 'SUPPORT' },
    });

    await signsInByCode(guarded);
    await signsInByCode(staff);
  });

  it('keeps every route that would let a code reset or skip a password closed', async () => {
    const phone = nextNumber();

    await auth('/sign-in/phone-number', { phoneNumber: phone, password: 'anything' }).expect(404);
    await auth('/phone-number/request-password-reset', { phoneNumber: phone }).expect(404);
    await auth('/phone-number/reset-password', {
      phoneNumber: phone,
      otp: '123456',
      newPassword: 'a-new-password-here',
    }).expect(404);
    await auth('/email-otp/request-password-reset', { email: 'a@example.com' }).expect(404);
    await auth('/phone-number/verify', {
      phoneNumber: phone,
      country: 'NP',
      code: '123456',
      updatePhoneNumber: true,
    }).expect(404);
  });

  it('sends no code to an address that stands in for a mobile or an erased buyer', async () => {
    await auth('/email-otp/send-verification-otp', {
      email: '9779841000001@phone.invalid',
      type: 'sign-in',
    }).expect(422);
  });
});

describe('signing in with a texted code', () => {
  it('makes an account from a mobile, which reaches what it proved at checkout', async () => {
    const phone = nextNumber();
    const order = await paidByPhone(phone);

    const signedIn = await auth('/phone-number/verify', {
      phoneNumber: phone,
      country: 'NP',
      code: await textedSignInCode(phone),
    }).expect(200);
    const cookie = cookieOf(signedIn);

    expect(phoneSale.sms.sent.at(-1)?.text).toMatch(/sign in/i);
    expect(await orderCodes(cookie)).toContain(order.code);

    const contacts = accountContactListSchema.parse((await account(cookie, '/contacts')).body);

    expect(contacts.items).toEqual([
      { id: null, kind: 'PHONE', value: e164(phone), provedAt: null },
    ]);

    // The next sign-in by the same mobile is the same account.
    const again = await auth('/phone-number/verify', {
      phoneNumber: phone,
      country: 'NP',
      code: await textedSignInCode(phone),
    }).expect(200);

    expect((again.body as { user: { id: string } }).user.id).toBe(
      (signedIn.body as { user: { id: string } }).user.id,
    );
  });

  it('texts no landline, and nowhere Mela does not text', async () => {
    await auth('/phone-number/send-otp', { phoneNumber: '014412345', country: 'NP' }).expect(422);
    await auth('/phone-number/send-otp', { phoneNumber: '+33612345678', country: 'NP' }).expect(
      422,
    );
    expect(
      await phoneSale.prisma.outboxEvent.count({
        where: {
          topic: SIGN_IN_CODE_REQUESTED_TOPIC,
          payload: { path: ['phone'], equals: '+33612345678' },
        },
      }),
    ).toBe(0);
  });
});
