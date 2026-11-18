import { auditListSchema, organizationSchema, problemSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

/**
 * Decision 766: Settings › General is one form. Country, home zone and how buyers reach the
 * organiser save with the rest, each recorded in the activity log like any other setting.
 */
describe('general settings', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createHttpApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const patch = (account: Account, orgId: string, body: object) =>
    request(app.getHttpServer())
      .patch(`/v1/organizations/${orgId}`)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send(body);

  it('saves the name, country, zone and support contact in one request, and logs each', async () => {
    const owner = await createAccount(app);
    const { id } = await createOrganization(app, owner);
    const response = await patch(owner, id, {
      name: 'Riverside Live',
      country: 'IE',
      timeZone: 'Europe/Dublin',
      supportEmail: 'help@riverside.example',
      supportPhone: '+353 1 555 0100',
    }).expect(200);

    expect(organizationSchema.parse(response.body)).toMatchObject({
      name: 'Riverside Live',
      country: 'IE',
      timeZone: 'Europe/Dublin',
      supportEmail: 'help@riverside.example',
      // Kept as digits, without the spaces it was typed with.
      supportPhone: '+35315550100',
      // The currency is its own choice: a country doesn't move what new events sell in.
      currency: 'GBP',
    });

    const log = auditListSchema.parse(
      (
        await request(app.getHttpServer())
          .get(`/v1/organizations/${id}/audit-log`)
          .set('Cookie', owner.cookie)
          .expect(200)
      ).body,
    );

    expect(log.items.map(({ action }) => action)).toEqual(
      expect.arrayContaining([
        'ORGANIZATION_RENAMED',
        'ORGANIZATION_COUNTRY_CHANGED',
        'ORGANIZATION_TIME_ZONE_CHANGED',
        'ORGANIZATION_CONTACT_CHANGED',
      ]),
    );
  });

  it('stores a zone by its canonical name, and refuses one that isn’t a zone', async () => {
    const owner = await createAccount(app);
    const { id } = await createOrganization(app, owner, 'NPR');
    const saved = await patch(owner, id, { timeZone: 'Asia/Katmandu' }).expect(200);

    expect(organizationSchema.parse(saved.body).timeZone).toBe('Asia/Kathmandu');

    const refused = await patch(owner, id, { timeZone: 'Mars/Olympus' }).expect(422);

    expect(problemSchema.parse(refused.body).meta).toMatchObject({
      fields: [expect.objectContaining({ path: 'timeZone' })],
    });
  });

  it('clears the support contact, and refuses an address that isn’t one', async () => {
    const owner = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    await patch(owner, id, { supportEmail: 'not an address' }).expect(422);
    await patch(owner, id, { supportEmail: 'help@riverside.example' }).expect(200);

    const cleared = await patch(owner, id, { supportEmail: '' }).expect(200);

    expect(organizationSchema.parse(cleared.body).supportEmail).toBe('');
  });

  it('lets only those who run the organisation change it', async () => {
    const owner = await createAccount(app);
    const finance = await createAccount(app);
    const { id } = await createOrganization(app, owner);

    await addMember(app, id, finance, 'finance');
    await patch(finance, id, { country: 'NP' }).expect(403);
  });
});
