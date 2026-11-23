import { accountDataExportSchema, accountDeletionSchema } from '@mela/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { ACCOUNT_DELETION_REQUESTED_TOPIC } from '../src/modules/buyers/index.js';

import { accountCalls } from './support/account-calls.js';
import { addMember, createAccount, createOrganization, type Account } from './support/accounts.js';
import { fakeEmails } from './support/emails.js';
import {
  accountContactHandler,
  accountDeletionHandler,
  lookupCodeHandlers,
} from './support/handlers.js';
import { phoneSaleSteps, startPhoneSale, type PhoneSale } from './support/phone-sale.js';

/**
 * A buyer account's rights over its data (doc 09; decision 1048): a copy of everything its proved
 * contacts reach, and closing it, which erases what they reach through My data's own erasure
 * (decision 319) and deletes the account. Orders stay, with only what the money needs.
 */
let phoneSale: PhoneSale;
const emails = fakeEmails();
const steps = phoneSaleSteps(() => phoneSale);
const { http, nextNumber, e164, paidByPhone } = steps;

const as = (account: Account) => accountCalls(http, account);

/** A paid order placed with this address, by a buyer with a name worth looking for. */
const paidWithEmail = (email: string) =>
  steps.paidWithEmail(email, { firstName: 'Zephyrine', lastName: 'Quillfeather' });

async function latest(topic: string) {
  return (
    await phoneSale.prisma.outboxEvent.findFirstOrThrow({
      where: { topic },
      orderBy: { id: 'desc' },
    })
  ).payload;
}

/** The code in the last email to the account's address, which a code's subject leads with. */
const codeEmailedTo = (account: Account) =>
  emails.send.mock.calls
    .findLast(([email]) => email.to === account.email)?.[0]
    .subject.slice(0, 6) ?? '';

/** Asks for the account's deletion code, and sends it as the worker would. */
async function deletionCode(account: Account): Promise<string> {
  await as(account).post('/deletion/code', { language: 'en' }).expect(202);
  await accountDeletionHandler(phoneSale.app, emails.sender).handle(
    await latest(ACCOUNT_DELETION_REQUESTED_TOPIC),
  );

  return codeEmailedTo(account);
}

const textedCode = (phone: string) =>
  /^(\d{6}) /.exec(
    phoneSale.sms.sent.filter(({ to }) => to === e164(phone)).at(-1)?.text ?? '',
  )?.[1] ?? '';

async function proveMobile(account: Account, phone: string) {
  await as(account).post('/contacts', { phone, country: 'NP' }).expect(202);
  await accountContactHandler(phoneSale.app, emails.sender, phoneSale.sms.sender).handle(
    await latest('account_contact.requested'),
  );
  await as(account)
    .post('/contacts/verify', { phone, country: 'NP', code: textedCode(phone) })
    .expect(200);
}

beforeAll(async () => {
  phoneSale = await startPhoneSale();
});

beforeEach(() => {
  phoneSale.sms.reset();
  emails.reset();
});

afterAll(async () => {
  await phoneSale.app.close();
});

describe('an account’s own copy of its data', () => {
  it('holds what every contact it proved reaches, and no one else’s', async () => {
    const account = await createAccount(phoneSale.app);
    const phone = nextNumber();
    const own = await paidWithEmail(account.email);
    const byMobile = await paidByPhone(phone);
    const stranger = await paidWithEmail(`stranger-${account.id}@example.com`);

    await proveMobile(account, phone);

    const copy = accountDataExportSchema.parse((await as(account).get('/data').expect(200)).body);
    const codes = copy.contacts.flatMap(({ orders }) => orders.map(({ code }) => code));

    expect(copy.contacts.map(({ email, phone: mobile }) => email ?? mobile)).toEqual([
      account.email,
      e164(phone),
    ]);
    expect(codes).toEqual(expect.arrayContaining([own.code, byMobile.code]));
    expect(codes).not.toContain(stranger.code);
  });

  it('answers nothing to someone signed out', async () => {
    await http().get('/v1/account/data').expect(401);
    await http().post('/v1/account/deletion/code').send({}).expect(401);
    await http().post('/v1/account/deletion').send({ code: 'ABC234' }).expect(401);
  });
});

describe('closing an account', () => {
  it('erases what its contacts reach, keeps the orders’ money, and deletes the account', async () => {
    const account = await createAccount(phoneSale.app);
    const phone = nextNumber();
    const own = await paidWithEmail(account.email);
    const byMobile = await paidByPhone(phone);

    await proveMobile(account, phone);

    const code = await deletionCode(account);
    const result = accountDeletionSchema.parse(
      (await as(account).post('/deletion', { code }).expect(200)).body,
    );

    expect(result.orders).toBe(2);

    const orders = await phoneSale.prisma.order.findMany({
      where: { id: { in: [own.id, byMobile.id] } },
    });

    for (const order of orders) {
      expect(order.firstName).not.toBe('Zephyrine');
      expect(order.email).not.toBe(account.email);
      expect(order.phone).toBe('');
      // What the money needs stays: the code, the total and the payment.
      expect([own.code, byMobile.code]).toContain(order.code);
      expect(order.totalMinor).toBeGreaterThan(0);
      expect(order.paymentReference).not.toBe('');
    }

    expect(await phoneSale.prisma.user.findUnique({ where: { id: account.id } })).toBeNull();
    expect(await phoneSale.prisma.buyerContact.count({ where: { userId: account.id } })).toBe(0);
    await as(account).get('/contacts').expect(401);
  });

  it('spends only a code asked for closing it: not a wrong one, nor My data’s erasure code', async () => {
    const account = await createAccount(phoneSale.app);

    await paidWithEmail(account.email);
    await as(account).post('/deletion', { code: 'ABC234' }).expect(422);

    await http()
      .post('/v1/buyer-data')
      .send({ email: account.email, purpose: 'erasure' })
      .expect(202);
    await lookupCodeHandlers(phoneSale.app, emails.sender).buyerData.handle(
      await latest('buyer_data.requested'),
    );

    await as(account)
      .post('/deletion', { code: codeEmailedTo(account) })
      .expect(422);
    expect(await phoneSale.prisma.user.findUnique({ where: { id: account.id } })).not.toBeNull();
  });

  it('refuses an account on an organiser’s team, and erases nothing', async () => {
    const account = await createAccount(phoneSale.app);
    const owner = await createAccount(phoneSale.app);
    const organization = await createOrganization(phoneSale.app, owner);
    const order = await paidWithEmail(account.email);

    const code = await deletionCode(account);

    await addMember(phoneSale.app, organization.id, account, 'finance');

    // Refused as the code is asked for, so no code that can never work is sent, and again at the
    // end, should the account join a team between the two.
    const refusedCode = await as(account).post('/deletion/code', {}).expect(409);

    expect((refusedCode.body as { code: string }).code).toBe('ACCOUNT_ON_A_TEAM');
    expect(
      await phoneSale.prisma.outboxEvent.count({
        where: {
          topic: ACCOUNT_DELETION_REQUESTED_TOPIC,
          payload: { path: ['email'], equals: account.email.toLowerCase() },
        },
      }),
    ).toBe(1);

    const refused = await as(account).post('/deletion', { code }).expect(409);

    expect((refused.body as { code: string }).code).toBe('ACCOUNT_ON_A_TEAM');
    expect(
      (await phoneSale.prisma.order.findUniqueOrThrow({ where: { id: order.id } })).firstName,
    ).toBe('Zephyrine');
  });

  it('leaves alone another account that signs in with an address this one proved', async () => {
    const other = await createAccount(phoneSale.app);
    const account = await createAccount(phoneSale.app);

    await paidWithEmail(other.email);
    await phoneSale.prisma.buyerContact.create({
      data: { userId: account.id, kind: 'EMAIL', value: other.email, provedAt: new Date() },
    });

    const code = await deletionCode(account);

    await as(account).post('/deletion', { code }).expect(200);
    expect(await phoneSale.prisma.user.findUnique({ where: { id: other.id } })).not.toBeNull();
  });
});
