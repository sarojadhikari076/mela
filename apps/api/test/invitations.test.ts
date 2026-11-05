import type { INestApplication } from '@nestjs/common';
import {
  invitationListSchema,
  invitationPreviewSchema,
  invitationSchema,
  memberListSchema,
  membershipSchema,
  problemSchema,
} from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { EnvService } from '../src/core/config/env.service.js';
import { PrismaService } from '../src/core/database/prisma.service.js';
import type { EmailSender, OutgoingEmail } from '../src/core/email/email-sender.js';
import type { DomainEventRegistry } from '../src/core/outbox/domain-event-registry.js';
import { Clock } from '../src/core/time/clock.js';
import { UserDirectory } from '../src/modules/identity/index.js';
import { InvitationEmailHandler } from '../src/modules/organizations/application/invitation-email.handler.js';
import { signInvitation } from '../src/modules/organizations/domain/invitation-token.js';
import { InvitationsRepository } from '../src/modules/organizations/infrastructure/invitations.repository.js';

import {
  addMember,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { EMAIL_SITE } from './support/email-site.js';

describe('team invitations', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let owner: Account;
  let admin: Account;
  let finance: Account;
  let organizationId: string;
  let otherOwner: Account;
  let otherOrganizationId: string;

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    organizationId = (await createOrganization(app, owner)).id;
    admin = await createAccount(app);
    await addMember(app, organizationId, admin, 'admin');
    finance = await createAccount(app);
    await addMember(app, organizationId, finance, 'finance');
    otherOwner = await createAccount(app);
    otherOrganizationId = (await createOrganization(app, otherOwner)).id;
  });

  afterAll(async () => {
    await app.close();
  });

  const invitationsPath = (org = organizationId) => `/v1/organizations/${org}/invitations`;
  const membersPath = (org = organizationId) => `/v1/organizations/${org}/members`;

  const send = (method: 'post' | 'patch' | 'delete', account: Account | null, path: string) => {
    const call = request(app.getHttpServer())[method](path).set('Origin', DASHBOARD_ORIGIN);

    return account ? call.set('Cookie', account.cookie) : call;
  };

  const emailOf = () => `invited-${crypto.randomUUID()}@example.com`;

  async function invite(email = emailOf(), role = 'door_staff', account = owner) {
    const response = await send('post', account, invitationsPath())
      .send({ email, role })
      .expect(201);

    return invitationSchema.parse(response.body);
  }

  const secret = () => app.get(EnvService).get('BETTER_AUTH_SECRET');

  async function tokenFor(id: string) {
    const { tokenNonce } = await prisma.invitation.findUniqueOrThrow({ where: { id } });

    return signInvitation(id, tokenNonce, secret());
  }

  const preview = (token: string) => send('post', null, '/v1/invitations/preview').send({ token });

  const accept = (account: Account, token: string) =>
    send('post', account, '/v1/invitations/accept').send({ token });

  const codeOf = (body: unknown) => problemSchema.parse(body).code;

  async function member(account: Account) {
    const response = await request(app.getHttpServer())
      .get(membersPath())
      .set('Cookie', owner.cookie)
      .expect(200);

    return memberListSchema.parse(response.body).items.find(({ userId }) => userId === account.id);
  }

  describe('inviting', () => {
    it('creates a pending invitation, lower-casing the address', async () => {
      const email = emailOf();
      const created = await invite(email.toUpperCase());

      expect(created).toMatchObject({ email, role: 'door_staff', state: 'PENDING' });
    });

    it('never puts anything that could rebuild the link in the outbox', async () => {
      const { id } = await invite();
      const rows = await prisma.outboxEvent.findMany({ where: { topic: 'invitation.sent' } });
      const row = rows.find(
        ({ payload }) => (payload as { invitationId: string }).invitationId === id,
      );

      expect(row?.payload).toEqual({ invitationId: id });
    });

    it('allows one pending invitation per address, even in parallel', async () => {
      const email = emailOf();
      const results = await Promise.all([
        send('post', owner, invitationsPath()).send({ email, role: 'finance' }),
        send('post', owner, invitationsPath()).send({ email, role: 'finance' }),
      ]);

      expect(results.map(({ status }) => status).sort((first, second) => first - second)).toEqual([
        201, 409,
      ]);
    });

    it('refuses someone already on the team', async () => {
      const response = await send('post', owner, invitationsPath())
        .send({ email: finance.email, role: 'door_staff' })
        .expect(409);

      expect(codeOf(response.body)).toBe('ALREADY_MEMBER');
    });

    it('never invites an owner', async () => {
      await send('post', owner, invitationsPath())
        .send({ email: emailOf(), role: 'owner' })
        .expect(422);
    });

    it('lets an admin invite staff, but not another admin', async () => {
      await invite(emailOf(), 'finance', admin);

      const response = await send('post', admin, invitationsPath())
        .send({ email: emailOf(), role: 'admin' })
        .expect(403);

      expect(codeOf(response.body)).toBe('ROLE_NOT_ALLOWED');
    });

    it('refuses staff, and treats another organization as missing', async () => {
      await send('post', finance, invitationsPath())
        .send({ email: emailOf(), role: 'finance' })
        .expect(403);
      await send('post', otherOwner, invitationsPath())
        .send({ email: emailOf(), role: 'finance' })
        .expect(404);
    });
  });

  describe('managing invitations', () => {
    it('lists only this organization’s pending invitations', async () => {
      const { id } = await invite();
      const response = await request(app.getHttpServer())
        .get(invitationsPath())
        .set('Cookie', owner.cookie)
        .expect(200);
      const { items } = invitationListSchema.parse(response.body);

      expect(items.map((item) => item.id)).toContain(id);

      const other = await request(app.getHttpServer())
        .get(invitationsPath(otherOrganizationId))
        .set('Cookie', otherOwner.cookie)
        .expect(200);

      expect(invitationListSchema.parse(other.body).items).toEqual([]);
    });

    it('kills the old link when resending, and extends the expiry', async () => {
      const { id } = await invite();
      const oldToken = await tokenFor(id);

      await prisma.invitation.update({
        where: { id },
        data: { expiresAt: new Date('2020-01-01T00:00:00.000Z') },
      });
      await send('post', owner, `${invitationsPath()}/${id}/resend`).expect(204);

      await preview(oldToken).expect(404);

      const fresh = await preview(await tokenFor(id)).expect(200);

      expect(invitationPreviewSchema.parse(fresh.body).state).toBe('PENDING');
    });

    it('revokes an invitation, so its link stops working', async () => {
      const { id, email } = await invite();
      const token = await tokenFor(id);
      const invited = await createAccount(app, email);

      await send('delete', owner, `${invitationsPath()}/${id}`).expect(204);

      const shown = await preview(token).expect(200);

      expect(invitationPreviewSchema.parse(shown.body).state).toBe('REVOKED');
      expect(codeOf((await accept(invited, token).expect(409)).body)).toBe(
        'INVITATION_UNAVAILABLE',
      );
    });

    it('can’t touch another organization’s invitation through its own route', async () => {
      const { id } = await invite();

      await send('delete', otherOwner, `${invitationsPath(otherOrganizationId)}/${id}`).expect(404);
      await send('post', otherOwner, `${invitationsPath(otherOrganizationId)}/${id}/resend`).expect(
        404,
      );

      const stored = await prisma.invitation.findUniqueOrThrow({ where: { id } });

      expect(stored.status).toBe('pending');
    });
  });

  describe('previewing a link', () => {
    it('shows who is inviting whom, with no sign-in', async () => {
      const { id, email } = await invite();
      const response = await preview(await tokenFor(id)).expect(200);

      expect(invitationPreviewSchema.parse(response.body)).toMatchObject({
        email,
        role: 'door_staff',
        state: 'PENDING',
      });
    });

    it.each(['nonsense', '01a192fa-0f9c-768d-bc55-fa5960054d91.abc'])(
      'gives nothing away for %s',
      async (token) => {
        expect(codeOf((await preview(token).expect(404)).body)).toBe('INVITATION_NOT_FOUND');
      },
    );

    it('refuses a forged signature on a real invitation', async () => {
      const { id } = await invite();

      await preview(signInvitation(id, 'guessed-nonce', secret())).expect(404);
    });
  });

  describe('accepting', () => {
    it('joins the organization with the invited role', async () => {
      const { id, email } = await invite(emailOf(), 'finance');
      const invited = await createAccount(app, email);
      const response = await accept(invited, await tokenFor(id)).expect(200);

      expect(membershipSchema.parse(response.body)).toMatchObject({
        id: organizationId,
        role: 'finance',
      });
      expect((await member(invited))?.role).toBe('finance');
    });

    it('matches the address whatever its case', async () => {
      const { id, email } = await invite();
      const invited = await createAccount(app, email.toUpperCase());

      await accept(invited, await tokenFor(id)).expect(200);
    });

    it('needs a signed-in user', async () => {
      const { id } = await invite();

      await send('post', null, '/v1/invitations/accept')
        .send({ token: await tokenFor(id) })
        .expect(401);
    });

    it('refuses someone else’s account, even with the right link', async () => {
      const { id } = await invite();
      const intruder = await createAccount(app);
      const response = await accept(intruder, await tokenFor(id)).expect(403);

      expect(codeOf(response.body)).toBe('INVITATION_WRONG_ACCOUNT');
      expect(await member(intruder)).toBeUndefined();
    });

    it('refuses an expired link', async () => {
      const { id, email } = await invite();
      const invited = await createAccount(app, email);

      await prisma.invitation.update({
        where: { id },
        data: { expiresAt: new Date('2020-01-01T00:00:00.000Z') },
      });

      await accept(invited, await tokenFor(id)).expect(409);
      expect(await member(invited)).toBeUndefined();
    });

    it('spends a link once, even in parallel', async () => {
      const { id, email } = await invite();
      const invited = await createAccount(app, email);
      const token = await tokenFor(id);
      const results = await Promise.all([accept(invited, token), accept(invited, token)]);

      expect(results.map(({ status }) => status).sort((first, second) => first - second)).toEqual([
        200, 409,
      ]);
      expect(await prisma.member.count({ where: { organizationId, userId: invited.id } })).toBe(1);
    });
  });

  describe('the email', () => {
    function handlerSending(sent: OutgoingEmail[]) {
      return new InvitationEmailHandler(
        { on: () => undefined } as unknown as DomainEventRegistry,
        app.get(InvitationsRepository),
        app.get(UserDirectory),
        {
          send: (email: OutgoingEmail) => {
            sent.push(email);

            return Promise.resolve();
          },
          site: EMAIL_SITE,
        } as unknown as EmailSender,
        app.get(EnvService),
        app.get(Clock),
      );
    }

    it('sends a link that works, once, however often the event arrives', async () => {
      const { id, email } = await invite();
      const sent: OutgoingEmail[] = [];
      const handler = handlerSending(sent);

      await handler.handle({ invitationId: id });
      await handler.handle({ invitationId: id });

      expect(sent).toHaveLength(1);
      expect(sent[0]?.to).toBe(email);
      expect(sent[0]?.html).toContain(await tokenFor(id));
      expect(sent[0]?.html).toContain('/invite#');
    });

    it('sends nothing for a revoked invitation', async () => {
      const { id } = await invite();
      const sent: OutgoingEmail[] = [];

      await send('delete', owner, `${invitationsPath()}/${id}`).expect(204);
      await handlerSending(sent).handle({ invitationId: id });

      expect(sent).toEqual([]);
    });

    it('stays unsent if delivery fails, so a retry sends it', async () => {
      const { id } = await invite();
      const failing = new InvitationEmailHandler(
        { on: () => undefined } as unknown as DomainEventRegistry,
        app.get(InvitationsRepository),
        app.get(UserDirectory),
        {
          send: () => Promise.reject(new Error('down')),
          site: EMAIL_SITE,
        } as unknown as EmailSender,
        app.get(EnvService),
        app.get(Clock),
      );

      await expect(failing.handle({ invitationId: id })).rejects.toThrow('down');

      const sent: OutgoingEmail[] = [];

      await handlerSending(sent).handle({ invitationId: id });
      expect(sent).toHaveLength(1);
    });
  });

  describe('managing members', () => {
    async function teammate(role: 'admin' | 'finance' | 'door_staff') {
      const account = await createAccount(app);

      await addMember(app, organizationId, account, role);

      const found = await member(account);

      if (!found) {
        throw new Error('Member was not added');
      }

      return { account, id: found.id };
    }

    const memberPath = (id: string, org = organizationId) => `${membersPath(org)}/${id}`;

    it('lets an owner change a role, which applies straight away', async () => {
      const { account, id } = await teammate('door_staff');

      await send('patch', owner, memberPath(id)).send({ role: 'admin' }).expect(204);
      expect((await member(account))?.role).toBe('admin');
    });

    it('stops an admin promoting anyone to admin', async () => {
      const { id } = await teammate('door_staff');

      await send('patch', admin, memberPath(id)).send({ role: 'admin' }).expect(403);
    });

    it('stops an admin changing or removing another admin', async () => {
      const { id } = await teammate('admin');

      await send('patch', admin, memberPath(id)).send({ role: 'finance' }).expect(403);
      await send('delete', admin, memberPath(id)).expect(403);
    });

    it('never changes or removes an owner, even by another owner', async () => {
      const coOwner = await createAccount(app);

      await addMember(app, organizationId, coOwner, 'owner');

      const id = (await member(coOwner))?.id ?? '';

      await send('patch', owner, memberPath(id)).send({ role: 'admin' }).expect(403);
      await send('delete', owner, memberPath(id)).expect(403);
    });

    it('never makes anyone an owner', async () => {
      const { id } = await teammate('finance');

      await send('patch', owner, memberPath(id)).send({ role: 'owner' }).expect(422);
    });

    it('stops people changing or removing themselves', async () => {
      const id = (await member(admin))?.id ?? '';

      await send('delete', admin, memberPath(id)).expect(403);
      await send('patch', admin, memberPath(id)).send({ role: 'finance' }).expect(403);
    });

    it('removes access straight away', async () => {
      const { account, id } = await teammate('finance');

      await send('delete', owner, memberPath(id)).expect(204);
      await request(app.getHttpServer())
        .get(`/v1/organizations/${organizationId}`)
        .set('Cookie', account.cookie)
        .expect(404);
    });

    it('treats another organization’s member as missing', async () => {
      const { id } = await teammate('finance');

      await send('delete', otherOwner, memberPath(id, otherOrganizationId)).expect(404);
      await send('patch', otherOwner, memberPath(id, otherOrganizationId))
        .send({ role: 'door_staff' })
        .expect(404);
    });
  });
});
