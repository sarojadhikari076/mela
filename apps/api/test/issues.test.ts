import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import {
  attentionListSchema,
  issueCountsSchema,
  issueDetailSchema,
  issueListSchema,
  reporterIssueSchema,
  type IssueDetail,
} from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import type { EmailSender, OutgoingEmail } from '#core/email/email-sender.js';
import type { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { IssueEmailsHandler } from '../src/modules/issues/application/issue-emails.handler.js';
import {
  ISSUE_REPORTED_TOPIC,
  ISSUE_REPORTER_UPDATE_TOPIC,
} from '../src/modules/issues/domain/issue-topics.js';
import { IssuesRepository } from '../src/modules/issues/infrastructure/issues.repository.js';
import { signOrder } from '../src/modules/orders/index.js';

import {
  addMember,
  anyAddress,
  assignToEvent,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { EMAIL_SITE } from './support/email-site.js';

const DAY_MS = 24 * 60 * 60 * 1000;

const details = {
  name: 'Issue Festival',
  description: 'By the river.',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};

const lost = {
  kind: 'LOST_ITEM',
  summary: 'Lost a blue rucksack',
  details: 'It has a laptop inside.',
  item: 'Blue rucksack',
  location: 'Main stage bar',
  when: 'About 9pm on Saturday',
  name: 'Ada Byron',
  email: 'Ada@Example.com',
  phone: '07700 900123',
};

describe('attendee issue reports', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let handler: IssueEmailsHandler;
  let sent: OutgoingEmail[];
  let owner: Account;
  let manager: Account;
  let finance: Account;
  let door: Account;
  let otherDoor: Account;
  let outsider: Account;
  let organizationId: string;
  let outsiderOrganizationId: string;
  let eventId: string;
  let slug: string;

  const http = () => request(app.getHttpServer());
  const orgPath = (org = organizationId) => `/v1/organizations/${org}`;
  const get = (path: string, account = owner) => http().get(path).set('Cookie', account.cookie);
  const send = (method: 'post' | 'patch', path: string, account = owner) =>
    http()[method](path).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN);

  const report = (body: object, eventSlug = slug) =>
    http().post(`/v1/events/${eventSlug}/issues`).set('X-Forwarded-For', anyAddress()).send(body);

  /** What the reporter's email links to, read the way the worker writes it. */
  async function reporterLink(reference: string): Promise<{ reference: string; token: string }> {
    const issue = await prisma.issue.findUniqueOrThrow({ where: { reference } });
    const row = await prisma.outboxEvent.findFirstOrThrow({
      where: { topic: ISSUE_REPORTED_TOPIC, payload: { path: ['issueId'], equals: issue.id } },
    });

    await handler.reported(row.payload);

    const link = /href="([^"]+\/issues\/[^"]+)"/.exec(sent.at(-1)?.html ?? '')?.[1] ?? '';
    const url = new URL(link);

    return { reference: url.pathname.split('/').at(-1) ?? '', token: url.hash.slice(1) };
  }

  async function reported(body: object = lost) {
    const { body: created } = (await report(body).expect(201)) as { body: { reference: string } };
    const issue = await prisma.issue.findUniqueOrThrow({ where: { reference: created.reference } });

    return { ...created, id: issue.id };
  }

  const reporterView = (reference: string, token: string) =>
    http().get(`/v1/issues/${reference}`).set('x-issue-token', token);

  const detail = async (id: string, account = owner) =>
    issueDetailSchema.parse((await get(`${orgPath()}/issues/${id}`, account).expect(200)).body);

  const patch = (issue: Pick<IssueDetail, 'id' | 'version'>, body: object, account = owner) =>
    send('patch', `${orgPath()}/issues/${issue.id}`, account)
      .set('If-Match', `"${String(issue.version)}"`)
      .send(body);

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    handler = new IssueEmailsHandler(
      { on: () => undefined } as unknown as DomainEventRegistry,
      app.get(IssuesRepository, { strict: false }),
      {
        send: (email: OutgoingEmail) => {
          sent.push(email);

          return Promise.resolve();
        },
        site: EMAIL_SITE,
      } as unknown as EmailSender,
      app.get(EnvService, { strict: false }),
    );

    owner = await createAccount(app);
    manager = await createAccount(app);
    finance = await createAccount(app);
    door = await createAccount(app);
    otherDoor = await createAccount(app);
    outsider = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    ({ id: outsiderOrganizationId } = await createOrganization(app, outsider));
    await addMember(app, organizationId, manager, 'event_manager');
    await addMember(app, organizationId, finance, 'finance');
    await addMember(app, organizationId, door, 'door_staff');
    await addMember(app, organizationId, otherDoor, 'door_staff');

    const created = (await send('post', `${orgPath()}/events`).send(details).expect(201)).body as {
      id: string;
      slug: string;
    };

    eventId = created.id;
    slug = created.slug;
    await prisma.event.update({ where: { id: eventId }, data: { status: 'PUBLISHED' } });
    await assignToEvent(app, organizationId, eventId, door);
    await assignToEvent(app, organizationId, eventId, manager);
  });

  beforeEach(() => {
    sent = [];
  });

  afterAll(async () => {
    await app.close();
  });

  describe('reporting', () => {
    it('takes a report from anyone, emails a private link, and shows it only with that link', async () => {
      const { reference } = await reported();
      const link = await reporterLink(reference);

      expect(link.reference).toBe(reference);
      expect(sent.at(-1)).toMatchObject({
        to: 'ada@example.com',
        subject: expect.stringContaining('passed your report') as string,
      });

      const view = reporterIssueSchema.parse(
        (await reporterView(reference, link.token).expect(200)).body,
      );

      expect(view).toMatchObject({
        reference,
        kind: 'LOST_ITEM',
        status: 'OPEN',
        summary: 'Lost a blue rucksack',
        item: 'Blue rucksack',
        eventName: 'Issue Festival',
        canReply: true,
      });

      // A wrong token and a wrong reference read the same, so neither can be guessed at.
      const wrong = await reporterView(reference, `${link.token}x`).expect(404);
      const missing = await reporterView('IR-ZZZZZZ', link.token).expect(404);

      expect(wrong.body).toMatchObject({ code: 'ISSUE_NOT_FOUND' });
      expect(missing.body).toMatchObject({ code: 'ISSUE_NOT_FOUND' });
      await http().get(`/v1/issues/${reference}`).expect(404);

      const stored = await prisma.issue.findUniqueOrThrow({ where: { reference } });

      expect(stored).toMatchObject({ source: 'PUBLIC', priority: 'NORMAL', needsReply: true });
      expect(JSON.stringify(stored)).not.toContain(link.token);
    });

    it('replaces a leaked link by raising its version', async () => {
      const { reference, id } = await reported();
      const { token } = await reporterLink(reference);

      await prisma.issue.update({ where: { id }, data: { linkVersion: 2 } });
      await reporterView(reference, token).expect(404);

      const fresh = await reporterLink(reference);

      await reporterView(reference, fresh.token).expect(200);
    });

    it('explains what to fix, and saves nothing', async () => {
      const before = await prisma.issue.count({ where: { eventId } });
      const response = await report({ ...lost, summary: '', email: 'not an email' }).expect(422);

      expect(JSON.stringify(response.body)).toContain('email');
      await report({ ...lost, kind: 'ALIENS' }).expect(422);
      await report({ ...lost, summary: 'x'.repeat(121) }).expect(422);
      expect(await prisma.issue.count({ where: { eventId } })).toBe(before);
    });

    it('answers a bot that fills the hidden field like a person, and saves nothing', async () => {
      const before = await prisma.issue.count({ where: { eventId } });

      await report({ ...lost, website: 'https://spam.example' }).expect(201);
      expect(await prisma.issue.count({ where: { eventId } })).toBe(before);
    });

    it('refuses drafts, and events more than 30 days past', async () => {
      const draft = (
        await send('post', `${orgPath()}/events`)
          .send({ ...details, name: 'Draft Issues' })
          .expect(201)
      ).body as { id: string; slug: string };

      await report(lost, draft.slug).expect(404);

      await prisma.event.update({
        where: { id: draft.id },
        data: { status: 'PUBLISHED' },
      });
      await prisma.occurrence.updateMany({
        where: { eventId: draft.id },
        data: {
          startsAt: new Date(Date.now() - 40 * DAY_MS),
          endsAt: new Date(Date.now() - 31 * DAY_MS),
        },
      });

      const closed = await report(lost, draft.slug).expect(409);

      expect(closed.body).toMatchObject({ code: 'ISSUE_REPORTING_CLOSED' });
    });

    it('links a report to the buyer’s order only when its token proves it', async () => {
      const code = `TP-${randomUUID()
        .replace(/[^A-Z2-9]/gi, '')
        .slice(0, 6)
        .toUpperCase()}`;
      const order = await prisma.order.create({
        data: {
          organizationId,
          eventId,
          checkoutId: randomUUID(),
          code,
          firstName: 'Ada',
          lastName: 'Byron',
          email: 'ada@example.com',
          subtotalMinor: 0,
          discountMinor: 0,
          buyerFeeMinor: 0,
          vatMinor: 0,
          totalMinor: 0,
          platformFeeMinor: 0,
          currency: 'GBP',
          feeMode: 'PASS_ON',
          vatRateBp: 0,
          pricingVersion: 2,
          paidAt: new Date(),
        },
      });
      const token = signOrder(order.id, app.get(EnvService).get('TICKET_SIGNING_SECRET'));
      const linked = (
        await report({ ...lost, orderCode: code })
          .set('x-order-token', token)
          .expect(201)
      ).body as { reference: string };
      const forged = (
        await report({ ...lost, orderCode: code })
          .set('x-order-token', 'forged')
          .expect(201)
      ).body as { reference: string };

      expect(
        await prisma.issue.findUniqueOrThrow({ where: { reference: linked.reference } }),
      ).toMatchObject({ source: 'BUYER', orderId: order.id });
      expect(
        await prisma.issue.findUniqueOrThrow({ where: { reference: forged.reference } }),
      ).toMatchObject({ source: 'PUBLIC', orderId: null });

      const { id } = await prisma.issue.findUniqueOrThrow({
        where: { reference: linked.reference },
      });

      expect((await detail(id)).orderCode).toBe(code);
    });

    it('starts a safety report urgent, and tells the people who run events', async () => {
      const { id, reference } = await reported({
        ...lost,
        kind: 'SAFETY',
        summary: 'Crush at the front barrier',
        item: '',
      });
      const issue = await prisma.issue.findUniqueOrThrow({ where: { id } });
      const notice = await prisma.outboxEvent.findFirst({
        where: { topic: 'team.notice', payload: { path: ['issueId'], equals: id } },
      });

      expect(issue.priority).toBe('URGENT');
      expect(notice?.payload).toMatchObject({
        kind: 'URGENT_ISSUE',
        reference,
        eventName: 'Issue Festival',
        kindLabel: 'Safety concern',
      });
    });
  });

  describe('the inbox', () => {
    it('lists what still needs dealing with, urgent first, and searches', async () => {
      const { id: lostId } = await reported({ ...lost, summary: 'Lost my green scarf' });
      const urgent = await reported({ ...lost, kind: 'SAFETY', summary: 'Smoke by stage two' });
      const list = issueListSchema.parse(
        (await get(`${orgPath()}/issues?eventId=${eventId}`).expect(200)).body,
      );

      expect(list.items[0]?.priority).toBe('URGENT');
      expect(list.items.map(({ id }) => id)).toEqual(expect.arrayContaining([lostId, urgent.id]));

      const found = issueListSchema.parse(
        (await get(`${orgPath()}/issues?q=green%20scarf`).expect(200)).body,
      );

      expect(found.items.map(({ id }) => id)).toEqual([lostId]);

      const counts = issueCountsSchema.parse(
        (await get(`${orgPath()}/issues/summary?eventId=${eventId}`).expect(200)).body,
      );

      expect(counts.urgent).toBeGreaterThan(0);
      expect(counts.needsReply).toBeGreaterThan(0);
    });

    it('puts the counts in the bell, for the roles that work reports and their events', async () => {
      await reported({ ...lost, kind: 'SAFETY', summary: 'Gate four is crushing' });

      const bell = async (account: Account) =>
        attentionListSchema.parse((await get(`${orgPath()}/attention`, account).expect(200)).body)
          .issues;

      expect((await bell(owner))?.urgent).toBeGreaterThan(0);
      expect((await bell(door))?.urgent).toBeGreaterThan(0);
      // Door staff on no event, and finance, who don't work reports.
      expect(await bell(otherDoor)).toEqual({ active: 0, open: 0, urgent: 0, needsReply: 0 });
      expect(await bell(finance)).toBeNull();
    });

    it('lets owners, managers and assigned door staff work reports, and not finance', async () => {
      const { id } = await reported();

      await get(`${orgPath()}/issues/${id}`, manager).expect(200);
      await get(`${orgPath()}/issues/${id}`, door).expect(200);
      await get(`${orgPath()}/issues`, finance).expect(403);
      await get(`${orgPath()}/issues/${id}`, finance).expect(403);

      // Door staff on no event see no reports, from the list or by id.
      const theirs = issueListSchema.parse(
        (await get(`${orgPath()}/issues?status=ALL`, otherDoor).expect(200)).body,
      );

      expect(theirs.total).toBe(0);
      await get(`${orgPath()}/issues/${id}`, otherDoor).expect(404);
    });

    it('never reaches another organisation', async () => {
      const { id } = await reported();

      await get(`${orgPath(outsiderOrganizationId)}/issues/${id}`, outsider).expect(404);
      await get(`${orgPath()}/issues/${id}`, outsider).expect(404);

      const theirs = issueListSchema.parse(
        (await get(`${orgPath(outsiderOrganizationId)}/issues?status=ALL`, outsider).expect(200))
          .body,
      );

      expect(theirs.total).toBe(0);
      await http().get(`${orgPath()}/issues`).expect(401);
    });
  });

  describe('working a report', () => {
    it('replies, notes privately, resolves, and the reporter sees only what is theirs', async () => {
      const { id, reference } = await reported();
      const { token } = await reporterLink(reference);

      await send('post', `${orgPath()}/issues/${id}/messages`)
        .send({ body: 'Checked with the bar staff.', isInternal: true })
        .expect(200);

      const replied = issueDetailSchema.parse(
        (
          await send('post', `${orgPath()}/issues/${id}/messages`)
            .send({ body: 'We have a blue rucksack at the information tent.' })
            .expect(200)
        ).body,
      );

      // The first reply means someone is on it, and nothing is owed any more.
      expect(replied).toMatchObject({ status: 'IN_PROGRESS', needsReply: false });

      const update = await prisma.outboxEvent.findFirstOrThrow({
        where: { topic: ISSUE_REPORTER_UPDATE_TOPIC, payload: { path: ['issueId'], equals: id } },
      });

      await handler.updated(update.payload);
      expect(sent.at(-1)?.html).toContain('information tent');
      expect(sent.at(-1)?.html).not.toContain('bar staff');

      const view = reporterIssueSchema.parse(
        (await reporterView(reference, token).expect(200)).body,
      );

      expect(view.messages.map(({ body }) => body)).toContain(
        'We have a blue rucksack at the information tent.',
      );
      expect(JSON.stringify(view)).not.toContain('bar staff');

      const resolved = issueDetailSchema.parse(
        (await patch(replied, { status: 'RESOLVED' }).expect(200)).body,
      );

      expect(resolved.status).toBe('RESOLVED');
      expect(resolved.resolvedAt).not.toBeNull();
      expect(
        await prisma.outboxEvent.count({
          where: {
            topic: ISSUE_REPORTER_UPDATE_TOPIC,
            AND: [
              { payload: { path: ['issueId'], equals: id } },
              { payload: { path: ['update'], equals: 'RESOLVED' } },
            ],
          },
        }),
      ).toBe(1);

      // The reporter writing again opens it, and the team owes a reply.
      await http()
        .post(`/v1/issues/${reference}/messages`)
        .set('x-issue-token', token)
        .send({ body: 'It also had a red keyring.' })
        .expect(200);

      const reopened = await detail(id);

      expect(reopened).toMatchObject({ status: 'OPEN', needsReply: true, resolvedAt: null });
      expect(reopened.messages.map(({ body }) => body)).toContain('It also had a red keyring.');
    });

    it('stops replies once closed, from both sides, until it is reopened', async () => {
      const { id, reference } = await reported();
      const { token } = await reporterLink(reference);
      const closed = issueDetailSchema.parse(
        (await patch(await detail(id), { status: 'CLOSED' }).expect(200)).body,
      );

      await http()
        .post(`/v1/issues/${reference}/messages`)
        .set('x-issue-token', token)
        .send({ body: 'Hello?' })
        .expect(409);
      await send('post', `${orgPath()}/issues/${id}/messages`).send({ body: 'Sorry' }).expect(409);
      // An internal note is still fine.
      await send('post', `${orgPath()}/issues/${id}/messages`)
        .send({ body: 'Spam, closed.', isInternal: true })
        .expect(200);
      // Closed can't jump to resolved, only reopen.
      await patch(await detail(id), { status: 'RESOLVED' }).expect(409);
      await patch(await detail(id), { status: 'OPEN' }).expect(200);
      expect(closed.status).toBe('CLOSED');
    });

    it('needs If-Match, and tells the second of two editors', async () => {
      const { id } = await reported();
      const first = await detail(id);

      await send('patch', `${orgPath()}/issues/${id}`).send({ priority: 'URGENT' }).expect(428);
      await patch(first, { priority: 'URGENT' }).expect(200);

      const late = await patch(first, { status: 'IN_PROGRESS' }).expect(409);

      expect(late.body).toMatchObject({ code: 'ISSUE_EDIT_CONFLICT' });
    });

    it('assigns only people who work this event’s reports', async () => {
      const { id } = await reported();
      const assignees = (await get(`${orgPath()}/issues/${id}/assignees`).expect(200)).body as {
        items: { userId: string }[];
      };
      const ids = assignees.items.map(({ userId }) => userId);

      expect(ids).toEqual(expect.arrayContaining([owner.id, manager.id, door.id]));
      expect(ids).not.toContain(finance.id);
      expect(ids).not.toContain(otherDoor.id);

      await patch(await detail(id), { assigneeId: finance.id }).expect(422);
      await patch(await detail(id), { assigneeId: otherDoor.id }).expect(422);
      await patch(await detail(id), { assigneeId: outsider.id }).expect(422);

      const assigned = issueDetailSchema.parse(
        (await patch(await detail(id), { assigneeId: door.id }).expect(200)).body,
      );

      expect(assigned.assigneeId).toBe(door.id);
      expect(assigned.messages.at(-1)).toMatchObject({ isInternal: true });
    });

    it('links a lost report to a found item both ways, and lets go of an old link', async () => {
      const { id: lostId } = await reported();
      const found = issueDetailSchema.parse(
        (
          await send('post', `${orgPath()}/events/${eventId}/issues`, door)
            .send({ kind: 'FOUND_ITEM', summary: 'Blue rucksack handed in', item: 'Rucksack' })
            .expect(201)
        ).body,
      );
      const other = issueDetailSchema.parse(
        (
          await send('post', `${orgPath()}/events/${eventId}/issues`)
            .send({ kind: 'FOUND_ITEM', summary: 'Another bag' })
            .expect(201)
        ).body,
      );

      expect(found).toMatchObject({ source: 'STAFF', status: 'OPEN', needsReply: false });

      const linked = issueDetailSchema.parse(
        (await patch(await detail(lostId), { relatedIssueId: found.id }).expect(200)).body,
      );

      expect(linked.related?.reference).toBe(found.reference);
      expect((await detail(found.id)).related?.id).toBe(lostId);

      await patch(await detail(lostId), { relatedIssueId: other.id }).expect(200);
      expect((await detail(found.id)).related).toBeNull();
      expect((await detail(other.id)).related?.id).toBe(lostId);

      // Only a lost report and a found item, at the same event.
      const safety = await reported({ ...lost, kind: 'SAFETY', summary: 'Smoke' });

      await patch(await detail(lostId), { relatedIssueId: safety.id }).expect(422);

      // Something the team logged has nobody to reply to.
      await send('post', `${orgPath()}/issues/${found.id}/messages`)
        .send({ body: 'Hello' })
        .expect(409);
    });

    it('keeps door staff to their events when logging', async () => {
      await send('post', `${orgPath()}/events/${eventId}/issues`, otherDoor)
        .send({ kind: 'FOUND_ITEM', summary: 'Phone' })
        .expect(404);
      await send('post', `${orgPath()}/events/${eventId}/issues`, finance)
        .send({ kind: 'FOUND_ITEM', summary: 'Phone' })
        .expect(403);
    });
  });
});
