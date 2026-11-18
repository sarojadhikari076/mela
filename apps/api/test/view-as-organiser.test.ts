import { randomUUID } from 'node:crypto';

import {
  currentUserSchema,
  platformAuditListSchema,
  platformViewStartedSchema,
  problemSchema,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';
import { createOpenApiDocument } from '#core/http/openapi.js';

import {
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

const WRITES: HttpMethod[] = ['post', 'put', 'patch', 'delete'];

/**
 * Decision 499: staff view an organisation's dashboard for 30 minutes, read only. Every mutating
 * route answers `READ_ONLY_VIEW`, walked from the live route list so a new one is covered.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let support: Account;
let outsider: Account;
let organizationId: string;
let otherOrganizationId: string;

const http = () => request(app.getHttpServer());
const as = (account: Account, method: HttpMethod, path: string) =>
  http()[method](path).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN);
const orgPath = (id = organizationId) => `/v1/organizations/${id}`;

const startView = (account: Account, id = organizationId) =>
  as(account, 'post', `/v1/platform/organizations/${id}/view`).send({
    reason: 'Organiser asked why their event page looks empty',
  });

const logged = async (query: string) =>
  platformAuditListSchema.parse(
    (await as(support, 'get', `/v1/platform/audit-log?q=${query}`).expect(200)).body,
  ).items;

beforeAll(async () => {
  app = await createHttpApp();
  prisma = app.get(PrismaService);

  const owner = await createAccount(app);

  organizationId = (await createOrganization(app, owner)).id;
  otherOrganizationId = (await createOrganization(app, await createAccount(app))).id;
  support = await createAccount(app);
  outsider = await createAccount(app);
  await prisma.user.update({ where: { id: support.id }, data: { platformRole: 'SUPPORT' } });
});

afterAll(async () => {
  await app.close();
});

/** Every organiser route that answers with a file, as the API describes itself, ready to call. */
function fileRoutes(nest: INestApplication<App>, organizationId: string): string[] {
  return Object.entries(createOpenApiDocument(nest).paths)
    .filter(([path, operations]) => {
      const ok = operations.get?.responses['200'];
      const types = ok !== undefined && 'content' in ok ? Object.keys(ok.content ?? {}) : [];

      return (
        path.startsWith('/v1/organizations/{orgId}') &&
        types.some((type) => type === 'text/csv' || type === 'application/pdf')
      );
    })
    .map(([path]) => path.replace('{orgId}', organizationId).replace(/\{\w+\}/g, randomUUID()));
}

/** The address as declared, with its last part in capitals, and with a slash on the end. */
function spellingsOf(path: string): string[] {
  const cut = path.lastIndexOf('/') + 1;

  return [path, path.slice(0, cut) + path.slice(cut).toUpperCase(), `${path}/`];
}

describe('viewing as an organiser', () => {
  it('lets no one but staff start one', async () => {
    await startView(outsider).expect(404);
  });

  it('can’t be seen before it starts', async () => {
    await as(support, 'get', `${orgPath()}/events`).expect(404);
  });

  it('starts for 30 minutes, with a reason, in the platform log', async () => {
    const before = Date.now();
    const { expiresAt } = platformViewStartedSchema.parse(
      (await startView(support).expect(201)).body,
    );

    expect(Date.parse(expiresAt) - before).toBeGreaterThanOrEqual(29 * 60_000);
    expect(Date.parse(expiresAt) - before).toBeLessThanOrEqual(31 * 60_000);
    expect((await logged('empty'))[0]).toMatchObject({
      action: 'VIEW_AS_ORGANIZER_STARTED',
      targetId: organizationId,
    });
  });

  it('reads the organisation as an admin would, and tells the dashboard', async () => {
    await as(support, 'get', `${orgPath()}/events`).expect(200);
    await as(support, 'get', `${orgPath()}/members`).expect(200);

    const me = currentUserSchema.parse((await as(support, 'get', '/v1/me').expect(200)).body);

    expect(me.viewing?.membership).toMatchObject({ id: organizationId, role: 'admin' });
  });

  // Decision 588: support reads what it needs to help, never health answers or a whole export.
  it('reads no health answers and takes no export', async () => {
    const refusals = await Promise.all(
      [
        `/orders/${randomUUID()}/sensitive-answers`,
        '/orders/export',
        `/events/${randomUUID()}/attendees/export`,
        `/events/${randomUUID()}/guests/export`,
      ].map(async (path) => problemSchema.parse((await as(support, 'get', orgPath() + path)).body)),
    );

    expect(refusals.map(({ code }) => code)).toEqual(refusals.map(() => 'STAFF_VIEW_RESTRICTED'));
  });

  /**
   * Every file an organiser can download, read from the API's own description: the exports, the
   * refund report, working tickets and invoices. Each is refused however its address is spelt,
   * because Express matches a route in capitals or with a slash on the end, which is how the first
   * version of this rule, a test on the address, could be walked round.
   */
  it('takes no file of the organiser’s, however its address is spelt', async () => {
    const files = fileRoutes(app, organizationId);

    expect(files.length).toBeGreaterThanOrEqual(10);

    const spellings = files.flatMap(spellingsOf);
    const answers = await Promise.all(
      spellings.map(async (path) => ({
        path,
        code: problemSchema.safeParse((await as(support, 'get', path)).body).data?.code,
      })),
    );

    expect(answers).toEqual(spellings.map((path) => ({ path, code: 'STAFF_VIEW_RESTRICTED' })));
  });

  it('refuses every change, on every route that makes one', async () => {
    const routes = Object.entries(createOpenApiDocument(app).paths)
      .filter(([path]) => path.includes('{orgId}'))
      .flatMap(([path, operations]) =>
        WRITES.filter((method) => method in operations).map((method) => ({ method, path })),
      );

    expect(routes.length).toBeGreaterThan(40);

    const refused = await Promise.all(
      routes.map(async ({ method, path }) => {
        const response = await as(
          support,
          method,
          path.replace('{orgId}', organizationId).replace(/\{\w+\}/g, randomUUID()),
        ).send({});

        return {
          route: `${method} ${path}`,
          code: problemSchema.safeParse(response.body).data?.code,
        };
      }),
    );

    expect(refused.filter(({ code }) => code !== 'READ_ONLY_VIEW')).toEqual([]);
  });

  it('opens only the organisation being viewed', async () => {
    await as(support, 'get', `${orgPath(otherOrganizationId)}/events`).expect(404);
  });

  // Decision 807: only a page that answered is noted, so made-up ids can't fill the record.
  it('notes a page only once it has answered', async () => {
    const madeUp = `${orgPath()}/orders/${randomUUID()}`;

    await as(support, 'get', madeUp).expect(404);

    const grant = await prisma.platformViewGrant.findFirstOrThrow({
      where: { staffUserId: support.id, endedAt: null },
    });

    expect(grant.viewedPaths).not.toContain(madeUp);
    expect(grant.viewedPaths).toContain(`${orgPath()}/events`);
  });

  it('ends on Exit, logging the pages that were opened', async () => {
    await as(support, 'post', '/v1/platform/view/end').expect(204);
    await as(support, 'get', `${orgPath()}/events`).expect(404);

    const entry = (await logged('')).find(({ action }) => action === 'VIEW_AS_ORGANIZER_ENDED');

    expect(entry?.details?.pages).toContain(`${orgPath()}/events`);
  });

  it('ends by itself once its time is up', async () => {
    await startView(support).expect(201);
    await prisma.platformViewGrant.updateMany({
      where: { staffUserId: support.id, endedAt: null },
      data: { startedAt: new Date(Date.now() - 3_600_000), expiresAt: new Date(Date.now() - 1) },
    });

    await as(support, 'get', `${orgPath()}/events`).expect(404);
    expect(
      currentUserSchema.parse((await as(support, 'get', '/v1/me').expect(200)).body).viewing,
    ).toBeNull();
  });
});
