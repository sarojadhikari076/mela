import {
  auditListSchema,
  eventSchema,
  invitationSchema,
  memberListSchema,
  type AuditAction,
  type AuditEntry,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';

import {
  addMember,
  createAccount,
  connectPayouts,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { eventPayload, ticketTypePayload } from './support/payloads.js';

const details = eventPayload({
  name: 'Audit Festival',
  description: 'By the river.',
  refundPolicy: 'UP_TO_7_DAYS',
});

describe('audit log', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let owner: Account;
  let finance: Account;
  let manager: Account;
  let organizationId: string;
  let otherOwner: Account;
  let otherOrganizationId: string;

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    owner = await createAccount(app);
    organizationId = (await createOrganization(app, owner)).id;
    await connectPayouts(app, organizationId);
    finance = await createAccount(app);
    await addMember(app, organizationId, finance, 'finance');
    manager = await createAccount(app);
    await addMember(app, organizationId, manager, 'event_manager');
    otherOwner = await createAccount(app);
    otherOrganizationId = (await createOrganization(app, otherOwner)).id;
  });

  afterAll(async () => {
    await app.close();
  });

  const orgPath = (org = organizationId) => `/v1/organizations/${org}`;

  const send = (method: 'post' | 'patch' | 'delete', account: Account, path: string) =>
    request(app.getHttpServer())
      [method](path)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

  const read = (account: Account, query = '', org = organizationId) =>
    request(app.getHttpServer())
      .get(`${orgPath(org)}/audit-log${query}`)
      .set('Cookie', account.cookie);

  async function entries(query = '') {
    return auditListSchema.parse((await read(owner, query).expect(200)).body).items;
  }

  /** The newest entry about this target, which proves the action reached the log. */
  async function entryFor(action: AuditAction, targetId: string): Promise<AuditEntry> {
    const items = await entries('?pageSize=100');
    const entry = items.find((item) => item.action === action && item.targetId === targetId);

    if (!entry) {
      throw new Error(`No ${action} entry for ${targetId}`);
    }

    return entry;
  }

  async function memberId(account: Account) {
    const response = await request(app.getHttpServer())
      .get(`${orgPath()}/members`)
      .set('Cookie', owner.cookie)
      .expect(200);

    return memberListSchema.parse(response.body).items.find(({ userId }) => userId === account.id)
      ?.id;
  }

  async function publishableEvent(name = details.name) {
    const created = await send('post', owner, `${orgPath()}/events`)
      .send({ ...details, name })
      .expect(201);
    const event = eventSchema.parse(created.body);
    const path = `${orgPath()}/events/${event.id}`;
    const category = await send('post', owner, `${path}/ticket-categories`)
      .send({ name: 'General', description: '' })
      .expect(201);

    await send('post', owner, `${path}/ticket-types`)
      .send(
        ticketTypePayload((category.body as { id: string }).id, { name: 'Pass', ownCapacity: 10 }),
      )
      .expect(201);

    return { event, path };
  }

  const act = (path: string, action: string, version: number, account = owner) =>
    send('post', account, `${path}/${action}`).set('If-Match', String(version));

  async function teammate(role: 'finance' | 'door_staff' = 'door_staff') {
    const account = await createAccount(app);

    await addMember(app, organizationId, account, role);

    return { account, id: (await memberId(account)) ?? '' };
  }

  async function invite(email = `audit-${crypto.randomUUID()}@example.com`) {
    const response = await send('post', owner, `${orgPath()}/invitations`)
      .send({ email, role: 'finance' })
      .expect(201);

    return invitationSchema.parse(response.body);
  }

  describe('what gets recorded', () => {
    it('records who changed a role, with the before and after', async () => {
      const { id } = await teammate();

      await send('patch', owner, `${orgPath()}/members/${id}`)
        .send({ role: 'finance' })
        .expect(204);

      const entry = await entryFor('MEMBER_ROLE_CHANGED', id);

      expect(entry).toMatchObject({
        actorEmail: owner.email,
        actorName: 'Test Organiser',
        before: { role: 'door_staff' },
        after: { role: 'finance' },
      });
      expect(entry.targetLabel).toBe('Test Organiser');
    });

    it('records nothing when a role doesn’t really change', async () => {
      const { id } = await teammate('finance');

      await send('patch', owner, `${orgPath()}/members/${id}`)
        .send({ role: 'finance' })
        .expect(204);

      await expect(entryFor('MEMBER_ROLE_CHANGED', id)).rejects.toThrow('No MEMBER_ROLE_CHANGED');
    });

    it('records a removal', async () => {
      const { id } = await teammate();

      await send('delete', owner, `${orgPath()}/members/${id}`).expect(204);

      expect((await entryFor('MEMBER_REMOVED', id)).before).toEqual({ role: 'door_staff' });
    });

    it('records each step of an invitation', async () => {
      const { id, email } = await invite();

      expect((await entryFor('INVITATION_SENT', id)).targetLabel).toBe(email);

      await send('post', owner, `${orgPath()}/invitations/${id}/resend`).expect(204);
      await entryFor('INVITATION_RESENT', id);

      await send('delete', owner, `${orgPath()}/invitations/${id}`).expect(204);
      await entryFor('INVITATION_WITHDRAWN', id);
    });

    it('records who accepted an invitation, as the person who joined', async () => {
      const { id, email } = await invite();
      const joiner = await createAccount(app, email);
      const { tokenNonce } = await prisma.invitation.findUniqueOrThrow({ where: { id } });
      const { signInvitation } =
        await import('../src/modules/organizations/domain/invitation-token.js');
      const { EnvService } = await import('#core/config/env.service.js');
      const token = signInvitation(id, tokenNonce, app.get(EnvService).get('BETTER_AUTH_SECRET'));

      await send('post', joiner, '/v1/invitations/accept').send({ token }).expect(200);

      const entry = await entryFor('INVITATION_ACCEPTED', id);

      expect(entry.actorEmail).toBe(email);
      expect(entry.after).toEqual({ role: 'finance' });
    });

    it('records each step of an event’s life', async () => {
      const { event, path } = await publishableEvent();
      const published = await act(path, 'publish', event.version).expect(200);

      expect(await entryFor('EVENT_PUBLISHED', event.id)).toMatchObject({
        targetLabel: details.name,
        before: { status: 'DRAFT' },
        after: { status: 'PUBLISHED' },
      });

      const unpublished = await act(
        path,
        'unpublish',
        eventSchema.parse(published.body).version,
      ).expect(200);

      await entryFor('EVENT_UNPUBLISHED', event.id);

      const republished = await act(
        path,
        'publish',
        eventSchema.parse(unpublished.body).version,
      ).expect(200);
      const cancelled = await act(
        path,
        'cancel',
        eventSchema.parse(republished.body).version,
      ).expect(200);

      await entryFor('EVENT_CANCELLED', event.id);
      await act(path, 'archive', eventSchema.parse(cancelled.body).version).expect(200);
      await entryFor('EVENT_ARCHIVED', event.id);
    });

    it('records a duplicate against the new event, naming the original', async () => {
      const { event, path } = await publishableEvent();
      const response = await send('post', owner, `${path}/duplicate`)
        .send({ name: 'Next Year', startsAt: '2031-07-02T15:00:00.000Z' })
        .expect(201);
      const copy = eventSchema.parse(response.body);

      expect(await entryFor('EVENT_DUPLICATED', copy.id)).toMatchObject({
        targetLabel: 'Next Year',
        before: { copiedFrom: details.name },
      });
      expect(event.id).not.toBe(copy.id);
    });

    it('keeps the secret parts of an invitation out of the log', async () => {
      const { id } = await invite();
      const { tokenNonce } = await prisma.invitation.findUniqueOrThrow({ where: { id } });
      const stored = await prisma.auditLog.findMany({ where: { targetId: id } });

      expect(JSON.stringify(stored)).not.toContain(tokenNonce);
    });
  });

  describe('truthfulness', () => {
    it('records nothing for an action that was refused', async () => {
      const { event, path } = await publishableEvent();

      await act(path, 'cancel', event.version).expect(409);
      await act(path, 'publish', event.version, finance).expect(403);

      await expect(entryFor('EVENT_CANCELLED', event.id)).rejects.toThrow();
      await expect(entryFor('EVENT_PUBLISHED', event.id)).rejects.toThrow();
    });

    it('undoes the action if the entry can’t be written', async () => {
      const { event, path } = await publishableEvent();
      const failing = vi
        .spyOn(app.get(AuditLog, { strict: false }), 'record')
        .mockRejectedValueOnce(new Error('log unavailable'));

      await act(path, 'publish', event.version).expect(500);
      failing.mockRestore();

      expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).status).toBe(
        'DRAFT',
      );
    });

    it('undoes a role change if the entry can’t be written', async () => {
      const { id } = await teammate();
      const failing = vi
        .spyOn(app.get(AuditLog, { strict: false }), 'record')
        .mockRejectedValueOnce(new Error('log unavailable'));

      await send('patch', owner, `${orgPath()}/members/${id}`)
        .send({ role: 'finance' })
        .expect(500);
      failing.mockRestore();

      expect((await prisma.member.findUniqueOrThrow({ where: { id } })).role).toBe('door_staff');
    });

    it('takes the entry back too if the action fails after it’s written', async () => {
      const { event, path } = await publishableEvent();
      const audit = app.get(AuditLog, { strict: false });
      const record = audit.record.bind(audit);
      const failing = vi
        .spyOn(audit, 'record')
        .mockImplementationOnce(async (transaction, entry) => {
          await record(transaction, entry);

          throw new Error('failed after writing');
        });

      await act(path, 'publish', event.version).expect(500);
      failing.mockRestore();

      expect(await prisma.auditLog.count({ where: { targetId: event.id } })).toBe(0);
    });

    it('keeps the name someone had at the time', async () => {
      const { id } = await invite();

      await prisma.user.update({ where: { id: owner.id }, data: { name: 'Renamed Later' } });

      const entry = await entryFor('INVITATION_SENT', id);

      await prisma.user.update({ where: { id: owner.id }, data: { name: 'Test Organiser' } });
      expect(entry.actorName).toBe('Test Organiser');
    });
  });

  describe('append-only', () => {
    async function anyEntry() {
      const { id } = await invite();

      return prisma.auditLog.findFirstOrThrow({ where: { targetId: id } });
    }

    it('refuses an update, even directly in the database', async () => {
      const { id } = await anyEntry();

      await expect(
        prisma.auditLog.update({ where: { id }, data: { actorName: 'Someone else' } }),
      ).rejects.toThrow('append-only');
    });

    it('refuses a delete', async () => {
      const { id } = await anyEntry();

      await expect(prisma.auditLog.delete({ where: { id } })).rejects.toThrow('append-only');
    });

    it('refuses a truncate', async () => {
      await expect(prisma.$executeRawUnsafe('TRUNCATE audit_log')).rejects.toThrow('append-only');
    });
  });

  describe('reading', () => {
    it('pages by cursor to what skipping gives, newest first (decision 569)', async () => {
      const everything = auditListSchema.parse(
        (await read(owner, '?pageSize=100').expect(200)).body,
      );

      expect(everything.items.length).toBeGreaterThan(3);

      const first = auditListSchema.parse((await read(owner, '?pageSize=2').expect(200)).body);
      const second = auditListSchema.parse(
        (
          await read(
            owner,
            `?pageSize=2&page=2&after=${encodeURIComponent(first.nextCursor ?? '')}`,
          ).expect(200)
        ).body,
      );

      expect(first.nextCursor).toBeDefined();
      expect(second.items.map(({ id }) => id)).toEqual(
        everything.items.slice(2, 4).map(({ id }) => id),
      );
    });

    it('lists newest first and pages without repeats', async () => {
      for (let count = 0; count < 3; count += 1) {
        await invite();
      }

      const first = auditListSchema.parse((await read(owner, '?pageSize=2').expect(200)).body);

      expect(first.items).toHaveLength(2);
      expect(first.total).toBeGreaterThan(2);

      const second = auditListSchema.parse(
        (await read(owner, '?pageSize=2&page=2').expect(200)).body,
      );
      const ids = [...first.items, ...second.items].map(({ id }) => id);

      expect(new Set(ids).size).toBe(ids.length);
      expect(ids).toEqual([...ids].sort().reverse());
    });

    it('filters by category', async () => {
      await invite();

      const { event, path } = await publishableEvent();

      await act(path, 'publish', event.version).expect(200);

      const team = await entries('?category=TEAM&pageSize=100');
      const events = await entries('?category=EVENTS&pageSize=100');

      expect(team.length).toBeGreaterThan(0);
      expect(team.every(({ action }) => !action.startsWith('EVENT_'))).toBe(true);
      expect(events.length).toBeGreaterThan(0);
      expect(events.every(({ action }) => action.startsWith('EVENT_'))).toBe(true);
    });

    it('searches who did it and what it was done to', async () => {
      const matching = await entries(`?q=${encodeURIComponent(owner.email)}&pageSize=100`);

      expect(matching.length).toBeGreaterThan(0);
      expect(matching.every(({ actorEmail }) => actorEmail === owner.email)).toBe(true);
      await expect(entries('?q=nobody-at-all')).resolves.toEqual([]);
    });

    it('is only for owners and admins', async () => {
      await read(finance).expect(403);
      await read(manager).expect(403);
    });

    it('never shows one organization another’s entries', async () => {
      await invite();

      const own = await read(otherOwner, '', otherOrganizationId).expect(200);

      // Only its own record of the terms it was created under.
      expect(
        auditListSchema.parse(own.body).items.map(({ action, targetId }) => ({ action, targetId })),
      ).toEqual([{ action: 'ORGANISER_TERMS_ACCEPTED', targetId: otherOrganizationId }]);
      await read(otherOwner).expect(404);
    });

    it('refuses a bad page or category', async () => {
      await read(owner, '?page=nonsense').expect(422);
      await read(owner, '?category=NOPE').expect(422);
    });
  });
});
