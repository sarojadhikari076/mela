import {
  accountContactListSchema,
  accountFamilySessionsSchema,
  accountOrdersSchema,
} from '@mela/contracts';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { ACCOUNT_CONTACT_REQUESTED_TOPIC } from '../src/modules/buyers/index.js';

import { createAccount, DASHBOARD_ORIGIN, type Account } from './support/accounts.js';
import { fakeEmails } from './support/emails.js';
import { accountContactHandler } from './support/handlers.js';
import { phoneSaleSteps, startPhoneSale, type PhoneSale } from './support/phone-sale.js';

/**
 * ADR 0012 and decision 1033: a buyer account reaches the orders placed with the contacts it
 * proved, and the family pages its proved mobile opens, and nothing else. A number merely typed on
 * an order reaches nothing, as Find my tickets' rule says (decision 455).
 */
let phoneSale: PhoneSale;
let handler: ReturnType<typeof accountContactHandler>;
const emails = fakeEmails();
const { http, saveDetails, newCheckout, pay, nextNumber, nextUkNumber, e164, paidByPhone } =
  phoneSaleSteps(() => phoneSale);

const as = (account: Account) => ({
  get: (path: string) =>
    http().get(`/v1/account${path}`).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN),
  post: (path: string, body: object) =>
    http()
      .post(`/v1/account${path}`)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send(body),
  delete: (path: string) =>
    http()
      .delete(`/v1/account${path}`)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN),
});

/** A paid order placed with this address, its number left unproved. */
async function paidWithEmail(email: string, phone = nextNumber()) {
  const checkout = await newCheckout();

  await saveDetails(checkout, { phone, phoneChannel: null, email }).expect(200);

  return pay(checkout);
}

async function queued() {
  return (
    await phoneSale.prisma.outboxEvent.findFirstOrThrow({
      where: { topic: ACCOUNT_CONTACT_REQUESTED_TOPIC },
      orderBy: { id: 'desc' },
    })
  ).payload;
}

const textedCode = (phone: string) =>
  /^(\d{6}) /.exec(
    phoneSale.sms.sent.filter(({ to }) => to === e164(phone)).at(-1)?.text ?? '',
  )?.[1] ?? '';

/** Asks for a code to the mobile, sends it as the worker would, and types it. */
async function proveMobile(account: Account, phone: string) {
  await as(account).post('/contacts', { phone, country: 'NP' }).expect(202);
  await handler.handle(await queued());

  const verified = await as(account)
    .post('/contacts/verify', { phone, country: 'NP', code: textedCode(phone) })
    .expect(200);

  return accountContactListSchema.parse(verified.body);
}

const orderCodes = async (account: Account) =>
  accountOrdersSchema
    .parse((await as(account).get('/orders').expect(200)).body)
    .orders.map(({ code }) => code);

beforeAll(async () => {
  phoneSale = await startPhoneSale();
  handler = accountContactHandler(phoneSale.app, emails.sender, phoneSale.sms.sender);
});

beforeEach(() => {
  phoneSale.sms.reset();
  emails.reset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await phoneSale.app.close();
});

describe('a buyer account', () => {
  it('reaches the orders placed with the address it signs in with, and no one else’s', async () => {
    const account = await createAccount(phoneSale.app);
    const own = await paidWithEmail(account.email);
    const stranger = await paidWithEmail(`stranger-${account.id}@example.com`);

    const codes = await orderCodes(account);

    expect(codes).toContain(own.code);
    expect(codes).not.toContain(stranger.code);
  });

  it('reaches what a proved mobile was proved on at checkout, and never a number merely typed', async () => {
    const account = await createAccount(phoneSale.app);
    const phone = nextNumber();
    const proved = await paidByPhone(phone);
    const typed = await paidWithEmail(`typed-${account.id}@example.com`, phone);

    const contacts = await proveMobile(account, phone);

    expect(contacts.items.map(({ value }) => value)).toEqual([account.email, e164(phone)]);
    expect(phoneSale.sms.sent.at(-1)?.text).toMatch(/to add this number to your account/);

    const codes = await orderCodes(account);

    expect(codes).toContain(proved.code);
    expect(codes).not.toContain(typed.code);
  });

  it('reaches through a proof for a year, then only once the mobile is proved again (decision 1059)', async () => {
    const account = await createAccount(phoneSale.app);
    const phone = nextNumber();
    const proved = await paidByPhone(phone);
    const prisma = phoneSale.app.get(PrismaService);
    const provedMonthsAgo = (months: number) =>
      prisma.buyerContact.updateMany({
        where: { userId: account.id },
        data: { provedAt: new Date(Date.now() - months * 30 * 86_400_000) },
      });

    await proveMobile(account, phone);
    await provedMonthsAgo(11);
    expect(await orderCodes(account)).toContain(proved.code);

    await provedMonthsAgo(13);
    expect(await orderCodes(account)).not.toContain(proved.code);
    expect(
      accountContactListSchema
        .parse((await as(account).get('/contacts').expect(200)).body)
        .items.map(({ value }) => value),
    ).toEqual([account.email]);

    await proveMobile(account, phone);
    expect(await orderCodes(account)).toContain(proved.code);
  });

  it('texts nothing to a mobile abroad with nothing to open', async () => {
    const account = await createAccount(phoneSale.app);

    await as(account).post('/contacts', { phone: nextUkNumber(), country: 'GB' }).expect(202);
    await handler.handle(await queued());

    expect(phoneSale.sms.sent).toHaveLength(0);
  });

  it('texts a Nepali mobile with nothing yet, which may start a function (decision 1125)', async () => {
    const account = await createAccount(phoneSale.app);
    const phone = nextNumber();

    const contacts = await proveMobile(account, phone);

    expect(contacts.items.map(({ value }) => value)).toContain(e164(phone));
  });

  it('refuses a wrong code, and adds nothing', async () => {
    const account = await createAccount(phoneSale.app);
    const phone = nextNumber();

    await paidByPhone(phone);
    await as(account)
      .post('/contacts/verify', { phone, country: 'NP', code: '000000' })
      .expect(422);

    const contacts = accountContactListSchema.parse((await as(account).get('/contacts')).body);

    expect(contacts.items).toHaveLength(1);
  });

  it('moves a contact to the account that proves it last, and stops reaching through one removed', async () => {
    const first = await createAccount(phoneSale.app);
    const second = await createAccount(phoneSale.app);
    const phone = nextNumber();
    const order = await paidByPhone(phone);

    await proveMobile(first, phone);
    expect(await orderCodes(first)).toContain(order.code);

    await proveMobile(second, phone);
    expect(await orderCodes(first)).not.toContain(order.code);
    expect(await orderCodes(second)).toContain(order.code);

    const { items } = accountContactListSchema.parse((await as(second).get('/contacts')).body);
    const mobile = items.find(({ kind }) => kind === 'PHONE');

    await as(first)
      .delete(`/contacts/${mobile?.id ?? ''}`)
      .expect(404);
    await as(second)
      .delete(`/contacts/${mobile?.id ?? ''}`)
      .expect(204);
    expect(await orderCodes(second)).not.toContain(order.code);
  });

  it('answers nothing to someone signed out', async () => {
    await http().get('/v1/account/orders').expect(401);
    await http().get('/v1/account/contacts').expect(401);
  });
});

describe('a buyer account and a family’s functions (K1.2)', () => {
  it('opens a family session for a proved mobile that hosts a function (K1.2)', async () => {
    const account = await createAccount(phoneSale.app);
    const phone = nextNumber();

    await phoneSale.prisma.occasion.create({
      data: {
        kind: 'PASNI',
        setting: 'UNDECIDED',
        members: { create: { role: 'HOST', phone: e164(phone) } },
      },
    });
    await proveMobile(account, phone);

    const { items } = accountFamilySessionsSchema.parse(
      (await as(account).get('/family-sessions').expect(200)).body,
    );

    expect(items.map((item) => item.phone)).toEqual([e164(phone)]);
  });
});
