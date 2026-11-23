import {
  accountIssuesSchema,
  accountReportedIssueSchema,
  reporterIssueSchema,
} from '@mela/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { EnvService } from '#core/config/env.service.js';

import { ACCOUNT_DELETION_REQUESTED_TOPIC } from '../src/modules/buyers/index.js';
import { signOrder } from '../src/modules/orders/index.js';

import { accountCalls } from './support/account-calls.js';
import { anyAddress, createAccount, type Account } from './support/accounts.js';
import { fakeEmails } from './support/emails.js';
import { accountDeletionHandler } from './support/handlers.js';
import { phoneSaleSteps, startPhoneSale, type PhoneSale } from './support/phone-sale.js';

/**
 * Problems a buyer account reports and follows (decision 1049). Made signed in, a report is the
 * account's; the account also follows those made with an address it proved, as My data reaches
 * them, and nobody else's. Each opens on the reporter's own routes with the token it comes with.
 */
let phoneSale: PhoneSale;
const emails = fakeEmails();
const { http, nextNumber, paidByPhone, paidWithEmail } = phoneSaleSteps(() => phoneSale);

const lost = {
  kind: 'LOST_ITEM',
  summary: 'Lost a green scarf',
  details: 'Near the food stalls.',
  item: 'Green scarf',
  location: 'Food court',
  when: 'About 8pm',
  name: 'Wilhelmina Thistlewood',
  phone: '',
};

const as = (account: Account) => accountCalls(http, account);

const slug = () => phoneSale.sale.event.slug;
const orderToken = (orderId: string) =>
  signOrder(orderId, phoneSale.app.get(EnvService).get('TICKET_SIGNING_SECRET'));

const references = async (account: Account) =>
  accountIssuesSchema
    .parse((await as(account).get('/issues').expect(200)).body)
    .items.map(({ reference }) => reference);

beforeAll(async () => {
  phoneSale = await startPhoneSale();
});

afterAll(async () => {
  await phoneSale.app.close();
});

describe('a problem reported from an account', () => {
  it('is the account’s, linked to the order its token proves, and opens with the token it gives', async () => {
    const account = await createAccount(phoneSale.app);
    const order = await paidWithEmail(account.email);

    const created = accountReportedIssueSchema.parse(
      (
        await as(account)
          .post(
            '/issues',
            { ...lost, email: account.email, slug: slug(), orderCode: order.code },
            { 'x-order-token': orderToken(order.id) },
          )
          .expect(201)
      ).body,
    );

    const row = await phoneSale.prisma.issue.findUniqueOrThrow({
      where: { reference: created.reference },
    });

    expect(row.reporterUserId).toBe(account.id);
    expect(row.orderId).toBe(order.id);
    expect(row.source).toBe('BUYER');
    expect(await references(account)).toContain(created.reference);

    const opened = await http()
      .get(`/v1/issues/${created.reference}`)
      .set('x-issue-token', created.token)
      .expect(200);

    expect(reporterIssueSchema.parse(opened.body).summary).toBe(lost.summary);
  });

  it('reaches a phone-only account through the account, whatever address it typed', async () => {
    const account = await createAccount(phoneSale.app);
    const order = await paidByPhone(nextNumber());

    const created = accountReportedIssueSchema.parse(
      (
        await as(account)
          .post(
            '/issues',
            {
              ...lost,
              email: `typed-${account.id}@example.com`,
              slug: slug(),
              orderCode: order.code,
            },
            { 'x-order-token': orderToken(order.id) },
          )
          .expect(201)
      ).body,
    );

    expect(await references(account)).toContain(created.reference);
  });

  it('refuses an order token that isn’t the order’s, linking nothing', async () => {
    const account = await createAccount(phoneSale.app);
    const order = await paidWithEmail(account.email);

    const created = accountReportedIssueSchema.parse(
      (
        await as(account)
          .post(
            '/issues',
            { ...lost, email: account.email, slug: slug(), orderCode: order.code },
            { 'x-order-token': 'forged' },
          )
          .expect(201)
      ).body,
    );

    const row = await phoneSale.prisma.issue.findUniqueOrThrow({
      where: { reference: created.reference },
    });

    expect(row.orderId).toBeNull();
    expect(row.source).toBe('PUBLIC');
  });
});

describe('the problems an account follows', () => {
  it('include reports made on the public form with an address it proved, and no one else’s', async () => {
    const account = await createAccount(phoneSale.app);
    const other = await createAccount(phoneSale.app);
    const report = (email: string) =>
      http()
        .post(`/v1/events/${slug()}/issues`)
        .set('X-Forwarded-For', anyAddress())
        .send({ ...lost, email })
        .expect(201);
    const own = (await report(account.email)).body as { reference: string };
    const stranger = (await report(`stranger-${account.id}@example.com`)).body as {
      reference: string;
    };

    const listed = await references(account);

    expect(listed).toContain(own.reference);
    expect(listed).not.toContain(stranger.reference);
    expect(await references(other)).not.toContain(own.reference);
  });

  it('are scrubbed when the account closes, though their address was never proved', async () => {
    const account = await createAccount(phoneSale.app);
    const typed = `unproved-${account.id}@example.com`;
    const created = accountReportedIssueSchema.parse(
      (
        await as(account)
          .post('/issues', { ...lost, email: typed, slug: slug() })
          .expect(201)
      ).body,
    );

    await as(account).post('/deletion/code', {}).expect(202);
    await accountDeletionHandler(phoneSale.app, emails.sender).handle(
      (
        await phoneSale.prisma.outboxEvent.findFirstOrThrow({
          where: { topic: ACCOUNT_DELETION_REQUESTED_TOPIC },
          orderBy: { id: 'desc' },
        })
      ).payload,
    );

    const code =
      emails.send.mock.calls
        .findLast(([email]) => email.to === account.email)?.[0]
        .subject.slice(0, 6) ?? '';

    await as(account).post('/deletion', { code }).expect(200);

    const row = await phoneSale.prisma.issue.findUniqueOrThrow({
      where: { reference: created.reference },
    });

    expect(row.reporterName).not.toBe(lost.name);
    expect(row.reporterEmail).not.toBe(typed);
    expect(row.reporterUserId).toBeNull();
  });

  it('answers nothing to someone signed out', async () => {
    await http().get('/v1/account/issues').expect(401);
    await http()
      .post('/v1/account/issues')
      .send({ ...lost, email: 'someone@example.com', slug: slug() })
      .expect(401);
  });
});
