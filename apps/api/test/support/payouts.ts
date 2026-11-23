import { randomUUID } from 'node:crypto';

import {
  bankPayoutSchema,
  ledgerSummarySchema,
  type BankPayout,
  type CreatedCheckout,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { PrismaService } from '#core/database/prisma.service.js';

import { AccountSeal } from '../../src/modules/payouts/application/account-seal.js';

import {
  addMember,
  assignToEvent,
  createAccount,
  DASHBOARD_ORIGIN,
  type Account,
} from './accounts.js';
import { createHttpApp } from './create-http-app.js';
import { FakeEsewa } from './fake-esewa.js';
import { FakeKhalti } from './fake-khalti.js';
import { rupeeCheckout, rupeeSale, type RupeeSale } from './rupees.js';

/** What each Rs 1,575 order leaves the organiser once Mela's Rs 75 is kept. */
export const PROCEEDS_MINOR = 150_000;
export const ACCOUNT_NUMBER = '00101234567890';

const DAY_MS = 86_400_000;

export type Organiser = RupeeSale & {
  door: Account;
  finance: Account;
  doorOrderId: string | null;
};

type OrganiserArgs = { orders?: number; checked?: boolean; atTheDoor?: boolean };
type Method = 'get' | 'post' | 'put' | 'patch';

/**
 * An app with eSewa faked, a platform admin and a member of support staff, and what decision 466's
 * tests do with them: make organisers with money to pay out, and call the payout routes.
 */
export class PayoutWorld {
  readonly prisma: PrismaService;

  private constructor(
    readonly app: INestApplication<App>,
    private readonly esewa: FakeEsewa,
    readonly staff: Account,
    readonly support: Account,
  ) {
    this.prisma = app.get(PrismaService);
  }

  static async start(): Promise<PayoutWorld> {
    const esewa = new FakeEsewa();
    const app = await createHttpApp(undefined, undefined, { khalti: new FakeKhalti(), esewa });
    const prisma = app.get(PrismaService);
    const staff = await createAccount(app);
    const support = await createAccount(app);

    await prisma.user.update({ where: { id: staff.id }, data: { platformRole: 'ADMIN' } });
    await prisma.user.update({ where: { id: support.id }, data: { platformRole: 'SUPPORT' } });

    return new PayoutWorld(app, esewa, staff, support);
  }

  as(account: Account, method: Method, path: string): request.Test {
    return request(this.app.getHttpServer())
      [method](`/v1${path}`)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);
  }

  /** The organisation's payouts, as its owner unless someone else is named. */
  payouts(who: Organiser, account: Account = who.owner, method: Method = 'post', path = '') {
    return this.as(account, method, `/organizations/${who.organizationId}/payouts${path}`);
  }

  byStaff(id: string, step: string, body: object = {}, account = this.staff) {
    return this.as(account, 'post', `/platform/payouts/${id}/${step}`).send(body);
  }

  bankFile(payoutIds: string[]) {
    return this.as(this.staff, 'post', '/platform/payouts/export').send({ payoutIds });
  }

  async paidThroughEsewa(sale: RupeeSale): Promise<void> {
    const started = await rupeeCheckout(this.app, sale);
    const withToken = (call: request.Test, { token }: CreatedCheckout) =>
      call.set('x-checkout-token', token);
    const http = request(this.app.getHttpServer());

    await withToken(http.post(`/v1/checkouts/${started.id}/payment`), started)
      .send({ provider: 'ESEWA' })
      .expect(200);
    this.esewa.pay(this.esewa.latestFor(started.id)?.[0] ?? '');
    await withToken(http.post(`/v1/checkouts/${started.id}/payment/confirm`), started).expect(200);
  }

  /** An approved check, as staff leave it, with the account number sealed to this organisation. */
  async approveCheck(organizationId: string): Promise<void> {
    await this.prisma.organizerVerification.create({
      data: {
        organizationId,
        status: 'APPROVED',
        kind: 'INDIVIDUAL',
        legalName: 'Pemba Lama',
        panNumber: '301234567',
        address: 'Jhamsikhel Road, Lalitpur',
        bankName: 'Nabil Bank',
        bankBranch: 'Pulchowk',
        accountName: 'Pemba Lama',
        accountNumberSealed: this.seal(ACCOUNT_NUMBER, organizationId),
        accountNumberLast4: ACCOUNT_NUMBER.slice(-4),
        submittedAt: new Date(),
        reviewedAt: new Date(),
        reviewedById: this.staff.id,
        approvedAt: new Date(),
      },
    });
  }

  seal(accountNumber: string, organizationId: string): string {
    return this.app.get(AccountSeal).seal(accountNumber, organizationId);
  }

  /**
   * An organiser with `orders` paid rupee orders whose event ended over a week ago, so a new
   * organiser's hold is over and their proceeds can be paid out; and, if asked, a door sale made
   * while the event was on.
   */
  async organiser({ orders = 2, checked = true, atTheDoor = false }: OrganiserArgs = {}) {
    // A new organiser, whose money waits for its event's end plus the hold (decision 466).
    const sale = await rupeeSale(this.app, { trustLevel: 'NEW' });
    const door = await createAccount(this.app);
    const finance = await createAccount(this.app);

    await addMember(this.app, sale.organizationId, door, 'door_staff');
    await assignToEvent(this.app, sale.organizationId, sale.event.id, door);
    await addMember(this.app, sale.organizationId, finance, 'finance');

    for (let index = 0; index < orders; index += 1) {
      await this.paidThroughEsewa(sale);
    }

    const doorOrderId = atTheDoor ? await this.doorSale(sale, door) : null;

    await this.prisma.occurrence.updateMany({
      where: { eventId: sale.event.id },
      data: {
        startsAt: new Date(Date.now() - 9 * DAY_MS),
        endsAt: new Date(Date.now() - 8 * DAY_MS),
      },
    });

    if (checked) {
      await this.approveCheck(sale.organizationId);
    }

    return { ...sale, door, finance, doorOrderId } satisfies Organiser;
  }

  async available(who: Organiser): Promise<number> {
    const { currencies } = ledgerSummarySchema.parse(
      (await this.as(who.owner, 'get', `/organizations/${who.organizationId}/ledger`).expect(200))
        .body,
    );

    return currencies.find(({ currency }) => currency === 'NPR')?.available.amountMinor ?? 0;
  }

  async ask(who: Organiser, amountMinor?: number): Promise<BankPayout> {
    const response = await this.payouts(who)
      .send({ clientKey: randomUUID(), currency: 'NPR', amountMinor })
      .expect(201);

    return bankPayoutSchema.parse(response.body);
  }

  async ledgerKinds(payoutId: string) {
    const rows = await this.prisma.ledgerEntry.findMany({
      where: { payoutId },
      orderBy: { createdAt: 'asc' },
    });

    return rows.map(({ kind, amountMinor }) => [kind, amountMinor]);
  }

  /** A cash sale at the door: the organiser holds the money, and owes Mela its fee. */
  private async doorSale(sale: RupeeSale, door: Account): Promise<string> {
    const response = await this.as(
      door,
      'post',
      `/organizations/${sale.organizationId}/events/${sale.event.id}/box-office/sales`,
    )
      .send({
        key: randomUUID(),
        lines: [{ ticketTypeId: sale.ticketId, quantity: 1 }],
        payment: 'CASH',
      })
      .expect(201);

    return (response.body as { orderId: string }).orderId;
  }
}
