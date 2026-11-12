import {
  announcementListSchema,
  platformAnnouncementListSchema,
  problemSchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

/** Decision 500: notices from Mela, to everyone, a currency or chosen organisations. */
let app: INestApplication<App>;
let admin: Account;
let support: Account;
let pounds: { owner: Account; finance: Account; id: string };
let rupees: { owner: Account; id: string };

const http = () => request(app.getHttpServer());
const as = (account: Account, method: 'get' | 'post', path: string) =>
  http()[method](`/v1${path}`).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN);
const HOUR_MS = 3_600_000;

let counter = 0;

/** A notice published by admin, with a title nothing else uses, so each test finds its own. */
async function publish(change: object = {}) {
  counter += 1;

  const title = `Maintenance window ${String(counter)} ${String(Date.now())}`;

  await as(admin, 'post', '/platform/announcements')
    .send({
      titleEn: title,
      bodyEn: 'Payouts pause for an hour on Sunday night.',
      titleNe: 'मर्मत',
      bodyNe: 'आइतबार राति एक घण्टा भुक्तानी रोकिन्छ।',
      severity: 'WARNING',
      audience: 'EVERYONE',
      startsAt: new Date(Date.now() - 60_000).toISOString(),
      endsAt: new Date(Date.now() + HOUR_MS).toISOString(),
      reason: 'Telling organisers about the payout pause',
      ...change,
    })
    .expect(204);

  return title;
}

const shownTo = async (account: Account, organizationId: string) =>
  announcementListSchema
    .parse(
      (await as(account, 'get', `/organizations/${organizationId}/announcements`).expect(200)).body,
    )
    .items.map(({ titleEn }) => titleEn);

const idOf = async (title: string) => {
  const { items } = platformAnnouncementListSchema.parse(
    (await as(support, 'get', '/platform/announcements').expect(200)).body,
  );

  return items.find(({ titleEn }) => titleEn === title);
};

beforeAll(async () => {
  app = await createHttpApp();

  const prisma = app.get(PrismaService);

  admin = await createAccount(app);
  support = await createAccount(app);
  await prisma.user.update({ where: { id: admin.id }, data: { platformRole: 'ADMIN' } });
  await prisma.user.update({ where: { id: support.id }, data: { platformRole: 'SUPPORT' } });

  const poundsOwner = await createAccount(app);
  const finance = await createAccount(app);
  const poundsId = (await createOrganization(app, poundsOwner, 'GBP')).id;

  await addMember(app, poundsId, finance, 'finance');
  pounds = { owner: poundsOwner, finance, id: poundsId };

  const rupeesOwner = await createAccount(app);

  rupees = { owner: rupeesOwner, id: (await createOrganization(app, rupeesOwner, 'NPR')).id };
});

afterAll(async () => {
  await app.close();
});

describe('notices to organisers', () => {
  it('lets only an admin publish, with a reason', async () => {
    await as(support, 'post', '/platform/announcements').send({}).expect(403);
  });

  it('refuses a notice to a currency that names none', async () => {
    const response = await as(admin, 'post', '/platform/announcements')
      .send({
        titleEn: 'x',
        bodyEn: 'x',
        titleNe: 'x',
        bodyNe: 'x',
        severity: 'INFO',
        audience: 'CURRENCY',
        startsAt: new Date().toISOString(),
        endsAt: new Date(Date.now() + HOUR_MS).toISOString(),
        reason: 'A notice with no currency',
      })
      .expect(422);

    expect(JSON.stringify(problemSchema.parse(response.body).meta)).toContain('currency');
  });

  it('shows one to everyone to every member, until each puts it away', async () => {
    const title = await publish();

    expect(await shownTo(pounds.owner, pounds.id)).toContain(title);
    expect(await shownTo(rupees.owner, rupees.id)).toContain(title);

    const notice = await idOf(title);

    await as(pounds.owner, 'post', `/announcements/${notice?.id ?? ''}/dismiss`).expect(204);
    await as(pounds.owner, 'post', `/announcements/${notice?.id ?? ''}/dismiss`).expect(204);

    expect(await shownTo(pounds.owner, pounds.id)).not.toContain(title);
    // Putting it away is one person's: their teammate still sees it.
    expect(await shownTo(pounds.finance, pounds.id)).toContain(title);
    expect((await idOf(title))?.dismissals).toBe(1);
  });

  it('shows one to a currency only to organisations selling in it', async () => {
    const title = await publish({ audience: 'CURRENCY', currency: 'NPR' });

    expect(await shownTo(rupees.owner, rupees.id)).toContain(title);
    expect(await shownTo(pounds.owner, pounds.id)).not.toContain(title);
  });

  it('shows one to chosen organisations only to them', async () => {
    const title = await publish({ audience: 'ORGANIZATIONS', organizationIds: [pounds.id] });

    expect(await shownTo(pounds.owner, pounds.id)).toContain(title);
    expect(await shownTo(rupees.owner, rupees.id)).not.toContain(title);
  });

  it('waits for its start, and stops when ended early', async () => {
    const later = await publish({
      startsAt: new Date(Date.now() + HOUR_MS).toISOString(),
      endsAt: new Date(Date.now() + 2 * HOUR_MS).toISOString(),
    });

    expect(await shownTo(pounds.owner, pounds.id)).not.toContain(later);
    expect((await idOf(later))?.state).toBe('SCHEDULED');

    // Withdrawn before it starts, it reads as ended and never shows.
    await as(admin, 'post', `/platform/announcements/${(await idOf(later))?.id ?? ''}/end`)
      .send({ reason: 'The maintenance moved to next month' })
      .expect(204);
    expect((await idOf(later))?.state).toBe('ENDED');

    const now = await publish();

    await as(admin, 'post', `/platform/announcements/${(await idOf(now))?.id ?? ''}/end`)
      .send({ reason: 'The pause was called off' })
      .expect(204);

    expect(await shownTo(pounds.owner, pounds.id)).not.toContain(now);
    expect((await idOf(now))?.state).toBe('ENDED');
  });

  it('answers a notice that doesn’t exist as missing', async () => {
    await as(pounds.owner, 'post', `/announcements/${crypto.randomUUID()}/dismiss`).expect(404);
  });
});
