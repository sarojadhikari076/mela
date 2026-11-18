import {
  organizationReadinessSchema,
  problemSchema,
  type OrganizationReadiness,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  addMember,
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { eventPayload } from './support/payloads.js';

/** Decision 765: one readiness source for the home card and an event's checklist. */
describe('readiness', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createHttpApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const read = async (account: Account, orgId: string) =>
    organizationReadinessSchema.parse(
      (
        await request(app.getHttpServer())
          .get(`/v1/organizations/${orgId}/readiness`)
          .set('Cookie', account.cookie)
          .expect(200)
      ).body,
    );

  const statusOf = (readiness: OrganizationReadiness, id: string) =>
    readiness.steps.find((step) => step.id === id)?.status;

  it('starts a new organisation on its first event, with nothing marked ready', async () => {
    const owner = await createAccount(app);
    const { id } = await createOrganization(app, owner);
    const readiness = await read(owner, id);

    expect(readiness.isHidden).toBe(false);
    expect(readiness.steps.map(({ id: step }) => step)).toEqual([
      'account',
      'organisation',
      'event',
      'ticket',
      'publish',
      'payments',
      'profile',
      'team',
      'twoStep',
    ]);
    expect(statusOf(readiness, 'payments')).toBe('todo');
  });

  it('counts a draft as an event, not a ticket or a publish, and sees Stripe connect', async () => {
    const owner = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    await request(app.getHttpServer())
      .post(`/v1/organizations/${id}/events`)
      .set('Cookie', owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send(eventPayload())
      .expect(201);
    await connectPayouts(app, id);

    const readiness = await read(owner, id);

    expect(statusOf(readiness, 'event')).toBe('done');
    expect(statusOf(readiness, 'ticket')).toBe('todo');
    expect(statusOf(readiness, 'publish')).toBe('todo');
    expect(statusOf(readiness, 'payments')).toBe('done');
    expect(readiness.steps.find((step) => step.id === 'ticket')?.href).toMatch(
      /^\/events\/[^/]+\/tickets$/,
    );
  });

  it('is hidden for the member who hides it, and only for them', async () => {
    const owner = await createAccount(app);
    const admin = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    await addMember(app, id, admin, 'admin');

    const hide = (hidden: boolean) =>
      request(app.getHttpServer())
        .put(`/v1/organizations/${id}/readiness/visibility`)
        .set('Cookie', owner.cookie)
        .set('Origin', DASHBOARD_ORIGIN)
        .send({ hidden })
        .expect(200);
    const hidden = organizationReadinessSchema.parse((await hide(true)).body);

    expect(hidden.isHidden).toBe(true);
    expect(hidden.hiddenAt).not.toBeNull();
    expect((await read(admin, id)).isHidden).toBe(false);
    await hide(false);
    expect(await read(owner, id)).toMatchObject({ isHidden: false, hiddenAt: null });
  });

  it('leaves out steps a role can’t take', async () => {
    const owner = await createAccount(app);
    const door = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    await addMember(app, id, door, 'door_staff');

    expect((await read(door, id)).steps.map(({ id: step }) => step)).toEqual([
      'account',
      'organisation',
    ]);
  });

  it('tells nobody outside the organisation how far it has got', async () => {
    const owner = await createAccount(app);
    const outsider = await createAccount(app);
    const { id } = await createOrganization(app, owner);
    const response = await request(app.getHttpServer())
      .get(`/v1/organizations/${id}/readiness`)
      .set('Cookie', outsider.cookie)
      .expect(404);

    expect(problemSchema.parse(response.body).code).toBe('ORGANIZATION_NOT_FOUND');
  });
});
