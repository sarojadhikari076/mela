import { ALL_PUSH_KINDS, preferencesSchema, problemSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PersonalPreferences, UserDirectory } from '../src/modules/identity/index.js';
import { TeamNoticesHandler } from '../src/modules/organizations/application/team-notices.handler.js';
import { MembersRepository } from '../src/modules/organizations/infrastructure/members.repository.js';
import { OrganizationsRepository } from '../src/modules/organizations/infrastructure/organizations.repository.js';

import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { NO_REGISTRY } from './support/handlers.js';

/**
 * Account › Preferences and Notifications (decisions 845 and 846): each person's own choices,
 * reached only through their own session, and the team's emails that follow them.
 */
let app: INestApplication<App>;

beforeAll(async () => {
  app = await createHttpApp();
});

afterAll(async () => {
  await app.close();
});

const read = (account: Account) =>
  request(app.getHttpServer()).get('/v1/me/preferences').set('Cookie', account.cookie);

const change = (account: Account, body: unknown) =>
  request(app.getHttpServer())
    .patch('/v1/me/preferences')
    .set('Cookie', account.cookie)
    .set('Origin', DASHBOARD_ORIGIN)
    .send(body as object);

const EVERY_EMAIL_ON = {
  URGENT_ISSUE: true,
  PUBLISH_FAILED: true,
  REFUNDS_OWED: true,
  PAYOUT_SENT: true,
};

/** Every push either app sends, the team's and Mela's (decisions 1001, 1016 and 1050), on. */
const EVERY_PUSH_ON = Object.fromEntries(ALL_PUSH_KINDS.map((kind) => [kind, true]));

describe('your preferences', () => {
  it('start at the defaults: Home, and every email and push on', async () => {
    const person = await createAccount(app);

    expect(preferencesSchema.parse((await read(person).expect(200)).body)).toEqual({
      startPage: 'HOME',
      emails: EVERY_EMAIL_ON,
      pushes: EVERY_PUSH_ON,
    });
  });

  it('change one choice at a time, keeping the rest', async () => {
    const person = await createAccount(app);

    await change(person, { startPage: 'CALENDAR' }).expect(200);
    await change(person, { pushes: { MORNING_FUNCTIONS: false } }).expect(200);
    const response = await change(person, { emails: { REFUNDS_OWED: false } }).expect(200);

    expect(preferencesSchema.parse(response.body)).toEqual({
      startPage: 'CALENDAR',
      emails: { ...EVERY_EMAIL_ON, REFUNDS_OWED: false },
      pushes: { ...EVERY_PUSH_ON, MORNING_FUNCTIONS: false },
    });
    expect(preferencesSchema.parse((await read(person).expect(200)).body).emails.REFUNDS_OWED).toBe(
      false,
    );

    // Back on again, which stores nothing for it.
    await change(person, { emails: { REFUNDS_OWED: true } }).expect(200);
    expect(preferencesSchema.parse((await read(person).expect(200)).body).emails).toEqual(
      EVERY_EMAIL_ON,
    );
  });

  it('are each person’s own: one person’s choice never reaches another’s', async () => {
    const person = await createAccount(app);
    const other = await createAccount(app);

    await change(person, { startPage: 'EVENTS', emails: { URGENT_ISSUE: false } }).expect(200);

    expect(preferencesSchema.parse((await read(other).expect(200)).body)).toEqual({
      startPage: 'HOME',
      emails: EVERY_EMAIL_ON,
      pushes: EVERY_PUSH_ON,
    });
    // No route takes a person's id, so there is no address to ask for someone else's.
    await request(app.getHttpServer())
      .get(`/v1/me/preferences/${person.id}`)
      .set('Cookie', other.cookie)
      .expect(404);
  });

  it('refuse what isn’t a choice', async () => {
    const person = await createAccount(app);

    for (const body of [
      {},
      { startPage: 'SETTINGS' },
      { emails: { SIGN_IN_ALERTS: false } },
      { emails: { URGENT_ISSUE: 'no' } },
      { pushes: { NEW_ORDER: false } },
      { userId: person.id, startPage: 'HOME' },
    ]) {
      const refused = await change(person, body).expect(422);

      expect(problemSchema.parse(refused.body).code).toBe('VALIDATION_FAILED');
    }
  });

  it('are closed to anyone signed out', async () => {
    await request(app.getHttpServer()).get('/v1/me/preferences').expect(401);
    await request(app.getHttpServer())
      .patch('/v1/me/preferences')
      .set('Origin', DASHBOARD_ORIGIN)
      .send({ startPage: 'HOME' })
      .expect(401);
  });
});

describe('the team’s emails follow each person’s choice', () => {
  const { sender, sent, reset } = fakeEmails();
  let owner: Account;
  let admin: Account;
  let finance: Account;
  let organizationId: string;
  let handler: TeamNoticesHandler;

  const recipients = () => sent.map(({ to }) => to).sort();

  beforeAll(async () => {
    owner = await createAccount(app);
    admin = await createAccount(app);
    finance = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    await addMember(app, organizationId, admin, 'admin');
    await addMember(app, organizationId, finance, 'finance');
    handler = new TeamNoticesHandler(
      NO_REGISTRY,
      app.get(OrganizationsRepository, { strict: false }),
      app.get(MembersRepository, { strict: false }),
      app.get(UserDirectory, { strict: false }),
      app.get(PersonalPreferences, { strict: false }),
      sender,
    );
    await change(finance, { emails: { REFUNDS_OWED: false, PAYOUT_SENT: false } }).expect(200);
  });

  beforeEach(() => {
    reset();
  });

  it('leaves out whoever switched an email off, and still tells the rest', async () => {
    await handler.notice({
      kind: 'REFUNDS_OWED',
      organizationId,
      eventId: '01a19cb3-e925-728a-88e3-aa496c300572',
      eventSlug: 'riverside-festival-2031',
      eventName: 'Riverside Festival 2031',
      orders: 2,
      amountMinor: 4000,
      currency: 'GBP',
    });

    expect(recipients()).toEqual([owner.email, admin.email].sort());
  });

  it('leaves out a sent payout for whoever switched those off', async () => {
    await handler.notice({
      kind: 'PAYOUT_UPDATED',
      organizationId,
      status: 'PAID',
      amountMinor: 50_000,
      currency: 'NPR',
      detail: 'NABIL-20261120-0042',
    });

    expect(recipients()).toEqual([owner.email]);
  });

  it('always sends a payout that failed, whatever was switched off', async () => {
    await handler.notice({
      kind: 'PAYOUT_UPDATED',
      organizationId,
      status: 'FAILED',
      amountMinor: 50_000,
      currency: 'NPR',
      detail: 'The account number was refused',
    });

    expect(recipients()).toEqual([owner.email, finance.email].sort());
  });
});
