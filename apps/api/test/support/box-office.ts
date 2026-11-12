import { randomUUID } from 'node:crypto';

import type { BoxOfficeSaleInputValues } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  addMember,
  assignToEvent,
  createAccount,
  DASHBOARD_ORIGIN,
  type Account,
} from './accounts.js';
import { createHttpApp } from './create-http-app.js';
import { FakeKhalti } from './fake-khalti.js';
import { fakeSms, type FakeSms } from './fake-sms.js';
import { rupeeSale, type RupeeSale } from './rupees.js';

/**
 * A rupee event with a door: door staff on it, and a Seller (an outlet) who has been given nothing
 * yet (decisions 456 and 457). The owner is the manager who sets places aside.
 */
export type BoxOffice = {
  app: INestApplication<App>;
  prisma: PrismaService;
  sms: FakeSms;
  sale: RupeeSale;
  door: Account;
  seller: Account;
};

export async function startBoxOffice(): Promise<BoxOffice> {
  const sms = fakeSms();
  // A rupee event is published only where a wallet can take its money, as Nepal's are.
  const app = await createHttpApp(undefined, undefined, {
    khalti: new FakeKhalti(),
    sms: sms.sender,
  });
  const sale = await rupeeSale(app);
  const door = await createAccount(app);
  const seller = await createAccount(app);

  await addMember(app, sale.organizationId, door, 'door_staff');
  await assignToEvent(app, sale.organizationId, sale.event.id, door);
  await addMember(app, sale.organizationId, seller, 'seller');

  return { app, prisma: app.get(PrismaService), sms, sale, door, seller };
}

/** What a member does in the door app and a manager in the dashboard, bound to a file's office. */
export function boxOfficeSteps(current: () => BoxOffice) {
  const as = (account: Account, method: 'get' | 'post' | 'put', path: string) =>
    request(current().app.getHttpServer())
      [method](`/v1/organizations/${current().sale.organizationId}${path}`)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);
  const eventPath = () => `/events/${current().sale.event.id}`;

  return {
    as,
    /** A sale of `quantity` of the event's ticket, paid in cash unless `change` says otherwise. */
    sell: (account: Account, quantity: number, change: Partial<BoxOfficeSaleInputValues> = {}) =>
      as(account, 'post', `${eventPath()}/box-office/sales`).send({
        key: randomUUID(),
        lines: [{ ticketTypeId: current().sale.ticketId, quantity }],
        payment: 'CASH',
        ...change,
      }),
    /** The owner sets aside several tickets for `account` in one save. */
    setAside: (account: Account, items: { ticketTypeId: string; quantity: number }[]) =>
      as(current().sale.owner, 'put', `${eventPath()}/allocations`).send({
        userId: account.id,
        items,
      }),
    /** The owner sets aside `quantity` of the event's ticket for `account`. */
    allocate: (account: Account, quantity: number) =>
      as(current().sale.owner, 'put', `${eventPath()}/allocations`).send({
        userId: account.id,
        items: [{ ticketTypeId: current().sale.ticketId, quantity }],
      }),
    report: (account: Account) => as(account, 'get', `${eventPath()}/box-office/report`),
    events: (account: Account) => as(account, 'get', '/box-office/events'),
    /** The ticket's own pool, which `ownCapacity` gave it. */
    pool: async () => {
      const { prisma, sale } = current();
      const link = await prisma.ticketTypePool.findFirstOrThrow({
        where: { ticketTypeId: sale.ticketId },
      });

      return prisma.inventoryPool.findUniqueOrThrow({ where: { id: link.poolId } });
    },
  };
}
