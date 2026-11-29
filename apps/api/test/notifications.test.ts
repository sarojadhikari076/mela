import type { INestApplication } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AuditLog, SYSTEM_ACTOR } from '#core/audit/audit-log.js';
import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../src/modules/events/index.js';
import { AccountEmailHandler } from '../src/modules/identity/application/account-email.handler.js';
import { PersonalPreferences, UserDirectory } from '../src/modules/identity/index.js';
import {
  SIGN_IN_METHOD_CHANGED_TOPIC,
  TWO_FACTOR_CHANGED_TOPIC,
  USER_SIGNED_UP_TOPIC,
} from '../src/modules/identity/infrastructure/account-outbox.js';
import { OrdersRepository, OrderTimeline } from '../src/modules/orders/index.js';
import { TeamNoticesHandler } from '../src/modules/organizations/application/team-notices.handler.js';
import { MembersRepository } from '../src/modules/organizations/infrastructure/members.repository.js';
import { OrganizationsRepository } from '../src/modules/organizations/infrastructure/organizations.repository.js';
import {
  MEMBER_REMOVED_TOPIC,
  MEMBER_ROLE_CHANGED_TOPIC,
  TEAM_NOTICE_TOPIC,
} from '../src/modules/organizations/infrastructure/team-notices.js';
import { PayoutAccountWriter } from '../src/modules/payments/application/payout-account-writer.service.js';
import { EventReminders } from '../src/modules/ticketing/application/event-reminders.service.js';
import { OrderEmailService } from '../src/modules/ticketing/application/order-email.service.js';
import { TicketPdfService } from '../src/modules/ticketing/application/ticket-pdf.service.js';
import { TicketIssuer, TicketKeys, TicketsRepository } from '../src/modules/ticketing/index.js';

import {
  addMember,
  anyAddress,
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { NO_REGISTRY } from './support/handlers.js';
import { ticketTypePayload } from './support/payloads.js';
import { secretFrom, totpCode } from './support/totp.js';

const HOUR_MS = 3_600_000;

const details = {
  description: 'By the river.',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  refundPolicy: 'UP_TO_7_DAYS',
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};

/** Team emails open through the switch page, so the right organisation is active (decision 284). */
const switchPath = (organizationId: string, path: string) =>
  `/switch?org=${organizationId}&amp;to=${encodeURIComponent(path)}`;

type SeededEvent = { id: string; ticketTypeId: string };

describe('notification emails', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const { send, sender, sent, reset } = fakeEmails();

  const http = () => request(app.getHttpServer());
  const auth = (path: string, cookie: string[]) =>
    http()
      .post(`/v1/auth${path}`)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('X-Forwarded-For', anyAddress())
      .set('Cookie', cookie);
  const api = (method: 'post' | 'patch' | 'delete', path: string, account: Account) =>
    http()[method](path).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN);

  /** The newest outbox row on a topic that names this user, as the worker would receive it. */
  async function queued(topic: string, field: string, value: string) {
    return prisma.outboxEvent.findMany({
      where: { topic, payload: { path: [field], equals: value } },
      orderBy: { createdAt: 'asc' },
    });
  }

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(() => {
    reset();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('account', () => {
    let handler: AccountEmailHandler;

    beforeAll(() => {
      handler = new AccountEmailHandler(
        NO_REGISTRY,
        app.get(UserDirectory, { strict: false }),
        sender,
      );
    });

    // ADR 0015: everyone signs up by a code, as buyers did, and a buyer is no organiser to welcome.
    it('queues no welcome for an account made by a code, and sends one when asked', async () => {
      const account = await createAccount(app);

      expect(await queued(USER_SIGNED_UP_TOPIC, 'userId', account.id)).toEqual([]);

      await handler.signedUp({ userId: account.id });

      expect(sent).toMatchObject([{ to: account.email, subject: 'Welcome to Mela' }]);
    });

    it('tells someone when two-step verification is turned on, then off', async () => {
      const account = await createAccount(app);
      const enabled = await auth('/two-factor/enable', account.cookie).send({}).expect(200);
      const secret = secretFrom((enabled.body as { totpURI: string }).totpURI);
      const verified = await auth('/two-factor/verify-totp', account.cookie)
        .send({ code: totpCode(secret) })
        .expect(200);

      account.cookie = verified.headers['set-cookie'] as unknown as string[];
      await auth('/two-factor/disable', account.cookie).send({}).expect(200);

      const rows = await queued(TWO_FACTOR_CHANGED_TOPIC, 'userId', account.id);

      expect(rows.map(({ payload }) => (payload as { isEnabled: boolean }).isEnabled)).toEqual([
        true,
        false,
      ]);

      for (const { payload } of rows) {
        await handler.twoFactorChanged(payload);
      }

      expect(sent.map(({ subject }) => subject)).toEqual([
        'Two-step verification was turned on',
        'Two-step verification was turned off',
      ]);
    });

    it('stays quiet about the provider someone signed up with, and speaks up when one is added later', async () => {
      const account = await createAccount(app);
      const joinedAt = (await prisma.user.findUniqueOrThrow({ where: { id: account.id } }))
        .createdAt;
      const notice = (at: Date) => ({
        userId: account.id,
        provider: 'google',
        isConnected: true,
        at: at.toISOString(),
      });

      await handler.signInMethodChanged(notice(new Date(joinedAt.getTime() + 1000)));

      expect(sent).toEqual([]);

      await handler.signInMethodChanged(notice(new Date(joinedAt.getTime() + HOUR_MS)));

      expect(sent).toMatchObject([
        { to: account.email, subject: 'Google sign-in was connected to your account' },
      ]);
      expect(await queued(SIGN_IN_METHOD_CHANGED_TOPIC, 'userId', account.id)).toEqual([]);
    });
  });

  describe('team', () => {
    let owner: Account;
    let admin: Account;
    let manager: Account;
    let finance: Account;
    let door: Account;
    let organizationId: string;
    let handler: TeamNoticesHandler;

    const memberId = async (account: Account) =>
      (
        await prisma.member.findFirstOrThrow({
          where: { organizationId, userId: account.id },
        })
      ).id;
    const recipients = () => sent.map(({ to }) => to).sort();

    beforeAll(async () => {
      owner = await createAccount(app);
      admin = await createAccount(app);
      manager = await createAccount(app);
      finance = await createAccount(app);
      door = await createAccount(app);
      ({ id: organizationId } = await createOrganization(app, owner));
      await addMember(app, organizationId, admin, 'admin');
      await addMember(app, organizationId, manager, 'event_manager');
      await addMember(app, organizationId, finance, 'finance');
      await addMember(app, organizationId, door, 'door_staff');
      handler = new TeamNoticesHandler(
        NO_REGISTRY,
        app.get(OrganizationsRepository, { strict: false }),
        app.get(MembersRepository, { strict: false }),
        app.get(UserDirectory, { strict: false }),
        app.get(PersonalPreferences, { strict: false }),
        sender,
      );
    });

    it('tells a person their role changed, by whom, and nothing when it stays the same', async () => {
      const id = await memberId(door);

      await api('patch', `/v1/organizations/${organizationId}/members/${id}`, owner)
        .send({ role: 'event_manager' })
        .expect(204);
      await api('patch', `/v1/organizations/${organizationId}/members/${id}`, owner)
        .send({ role: 'event_manager' })
        .expect(204);

      const rows = await queued(MEMBER_ROLE_CHANGED_TOPIC, 'userId', door.id);

      expect(rows).toHaveLength(1);

      await handler.roleChanged(rows[0]?.payload);

      expect(sent).toMatchObject([
        { to: door.email, subject: 'Your role at Riverside Festival is now Event manager' },
      ]);
      expect(sent[0]?.text).toContain('Test Organiser made you an event manager');
    });

    it('tells a person they were removed', async () => {
      const leaver = await createAccount(app);

      await addMember(app, organizationId, leaver, 'door_staff');
      await api(
        'delete',
        `/v1/organizations/${organizationId}/members/${await memberId(leaver)}`,
        owner,
      ).expect(204);

      const [row] = await queued(MEMBER_REMOVED_TOPIC, 'userId', leaver.id);

      await handler.removed(row?.payload);

      expect(sent).toMatchObject([
        { to: leaver.email, subject: 'You’ve been removed from Riverside Festival' },
      ]);
    });

    it('emails the people who manage events when a scheduled publish fails', async () => {
      const created = await api('post', `/v1/organizations/${organizationId}/events`, owner)
        .send({ ...details, name: 'Unready Festival' })
        .expect(201);
      const { id } = created.body as { id: string };
      const event = await prisma.event.update({
        where: { id },
        data: { publishAt: new Date('2030-06-01T09:00:00.000Z') },
      });

      await app.get(ClsService, { strict: false }).run(async () => {
        app.get(TenantContext, { strict: false }).enter(organizationId);
        app.get(AuditLog, { strict: false }).enter(SYSTEM_ACTOR);
        await app
          .get(EventsService, { strict: false })
          .markPublishFailed(id, event.version, new Date(), ['SELLABLE_TICKET', 'PAYOUTS']);
      });

      const [row] = await queued(TEAM_NOTICE_TOPIC, 'eventId', id);

      expect(row?.payload).toMatchObject({
        kind: 'PUBLISH_FAILED',
        missing: ['SELLABLE_TICKET', 'PAYOUTS'],
      });

      await handler.notice(row?.payload);

      expect(recipients()).toEqual([owner.email, admin.email, manager.email, door.email].sort());
      expect(sent[0]?.subject).toBe('Unready Festival didn’t go on sale');
      expect(sent[0]?.text).toContain('Put a ticket on sale. Connect Stripe to get paid.');
      expect(sent[0]?.html).toContain(switchPath(organizationId, `/events/${id}`));
    });

    it('emails the people who run events about an urgent report, and not finance', async () => {
      const created = await api('post', `/v1/organizations/${organizationId}/events`, owner)
        .send({ ...details, name: 'Urgent Festival' })
        .expect(201);
      const { id, slug } = created.body as { id: string; slug: string };

      await prisma.event.update({ where: { id }, data: { status: 'PUBLISHED' } });
      await request(app.getHttpServer())
        .post(`/v1/events/${slug}/issues`)
        .send({
          kind: 'SAFETY',
          summary: 'Crush at the front barrier',
          location: 'Main stage',
          name: 'Ada Byron',
          email: 'ada@example.com',
        })
        .expect(201);

      const [row] = await queued(TEAM_NOTICE_TOPIC, 'eventId', id);

      expect(row?.payload).toMatchObject({ kind: 'URGENT_ISSUE', location: 'Main stage' });

      await handler.notice(row?.payload);

      expect(recipients()).toContain(owner.email);
      expect(recipients()).toContain(manager.email);
      expect(recipients()).not.toContain(finance.email);
      expect(sent[0]?.subject).toBe('Urgent report at Urgent Festival');
      expect(sent[0]?.html).toContain(switchPath(organizationId, '/issues?issue='));
    });

    it('emails the owner and finance when Stripe changes the payout status, and not otherwise', async () => {
      await connectPayouts(app, organizationId);

      const { stripeAccountId } = await prisma.paymentAccount.findUniqueOrThrow({
        where: { organizationId },
      });
      const writer = app.get(PayoutAccountWriter, { strict: false });
      const needsDetails = { chargesEnabled: false, payoutsEnabled: false, detailsDue: true };

      await app.get(ClsService, { strict: false }).run(async () => {
        app.get(AuditLog, { strict: false }).enter(SYSTEM_ACTOR);
        await writer.applyState(stripeAccountId, 'Riverside Festival', needsDetails);
        await writer.applyState(stripeAccountId, 'Riverside Festival', needsDetails);
      });

      const rows = await queued(TEAM_NOTICE_TOPIC, 'organizationId', organizationId);
      const payouts = rows.filter(
        ({ payload }) => (payload as { kind: string }).kind === 'PAYOUTS_CHANGED',
      );

      expect(payouts).toHaveLength(1);
      expect(payouts[0]?.payload).toMatchObject({ before: 'ACTIVE', after: 'ACTION_NEEDED' });

      await handler.notice(payouts[0]?.payload);

      expect(recipients()).toEqual([owner.email, finance.email].sort());
      expect(sent[0]?.subject).toBe('Stripe needs something from Riverside Festival');
    });

    it('tells the people who can refund what a cancelled event owes', async () => {
      await handler.notice({
        kind: 'REFUNDS_OWED',
        organizationId,
        eventId: '01a19cb3-e925-728a-88e3-aa496c300572',
        eventSlug: 'riverside-festival-2030',
        eventName: 'Riverside Festival 2030',
        orders: 3,
        amountMinor: 6195,
        currency: 'GBP',
      });

      expect(recipients()).toEqual([owner.email, admin.email, finance.email].sort());
      expect(sent[0]?.subject).toBe('Riverside Festival 2030 is cancelled: £61.95 to refund');
      expect(sent[0]?.html).toContain(
        switchPath(organizationId, '/events/riverside-festival-2030'),
      );
    });
  });

  describe('event reminders', () => {
    let owner: Account;
    let organizationId: string;
    let reminders: EventReminders;

    async function eventStartingIn(hours: number, name: string) {
      const created = await api('post', `/v1/organizations/${organizationId}/events`, owner)
        .send({ ...details, name })
        .expect(201);
      const { id } = created.body as { id: string };
      const startsAt = new Date(Date.now() + hours * HOUR_MS);

      await api('post', `/v1/organizations/${organizationId}/events/${id}/ticket-categories`, owner)
        .send({ name: 'General', description: '' })
        .expect(201);

      const category = await prisma.ticketCategory.findFirstOrThrow({ where: { eventId: id } });
      const ticket = await api(
        'post',
        `/v1/organizations/${organizationId}/events/${id}/ticket-types`,
        owner,
      )
        .send(
          ticketTypePayload(category.id, {
            name: 'Entry',
            kind: 'FREE',
            priceMinor: 0,
            ownCapacity: 50,
          }),
        )
        .expect(201);

      await prisma.event.update({ where: { id }, data: { status: 'PUBLISHED' } });
      await prisma.occurrence.updateMany({
        where: { eventId: id },
        data: { startsAt, endsAt: new Date(startsAt.getTime() + 6 * HOUR_MS) },
      });

      return { id, ticketTypeId: (ticket.body as { id: string }).id };
    }

    /** A guest is a paid order with no Stripe, which is all a reminder needs. */
    async function orderFor(event: SeededEvent, guestEmail: string, paidHoursAgo: number) {
      const guest = await api(
        'post',
        `/v1/organizations/${organizationId}/events/${event.id}/guests`,
        owner,
      )
        .send({
          firstName: 'Nina',
          lastName: 'Simone',
          email: guestEmail,
          note: '',
          ticketTypeId: event.ticketTypeId,
          quantity: 2,
          sendEmail: true,
        })
        .expect(201);
      const { id: orderId } = guest.body as { id: string };

      await prisma.order.update({
        where: { id: orderId },
        data: { paidAt: new Date(Date.now() - paidHoursAgo * HOUR_MS) },
      });

      return orderId;
    }

    beforeAll(async () => {
      owner = await createAccount(app);
      ({ id: organizationId } = await createOrganization(app, owner));
      reminders = new EventReminders(
        app.get(EventsService, { strict: false }),
        app.get(OrdersRepository, { strict: false }),
        new OrderEmailService(
          app.get(OrderTimeline, { strict: false }),
          app.get(TicketsRepository, { strict: false }),
          app.get(TicketIssuer, { strict: false }),
          app.get(EventsService, { strict: false }),
          sender,
          app.get(TicketPdfService, { strict: false }),
          app.get(TenantContext, { strict: false }),
          app.get(ClsService, { strict: false }),
          app.get(EnvService, { strict: false }),
          app.get(TicketKeys, { strict: false }),
          app.get(Clock, { strict: false }),
        ),
        app.get(TenantContext, { strict: false }),
        app.get(ClsService, { strict: false }),
        app.get(Clock, { strict: false }),
      );
    });

    it('reminds each order once, the day before, and records it on the timeline', async () => {
      const soon = await eventStartingIn(20, 'Tomorrow Festival');
      const reminded = await orderFor(soon, 'early@example.com', 48);

      await reminders.sendDue();
      await reminders.sendDue();

      const mine = sent.filter(({ to }) => to === 'early@example.com');

      expect(mine).toHaveLength(1);
      expect(mine[0]?.subject).toMatch(/^Tomorrow Festival is (today|tomorrow): your tickets$/);
      expect(mine[0]?.html).not.toContain('cid:');
      expect(mine[0]?.text).toContain('your 2 tickets');

      const order = await prisma.order.findUniqueOrThrow({ where: { id: reminded } });

      expect(order.reminderSentAt).not.toBeNull();
      expect(
        await prisma.orderEvent.count({ where: { orderId: reminded, type: 'REMINDER_EMAILED' } }),
      ).toBe(1);
    });

    it('goes on past a reminder that fails, and tries it again on the next run', async () => {
      const soon = await eventStartingIn(20, 'Bounce Festival');
      const bounced = await orderFor(soon, 'bounce@example.com', 48);

      await orderFor(soon, 'after-bounce@example.com', 48);

      const deliver = send.getMockImplementation();

      send.mockImplementation((email) =>
        email.to === 'bounce@example.com'
          ? Promise.reject(new Error('Mailbox full'))
          : (deliver?.(email) ?? Promise.resolve()),
      );

      try {
        await reminders.sendDue();
      } finally {
        if (deliver) {
          send.mockImplementation(deliver);
        }
      }

      expect(sent.map(({ to }) => to)).toContain('after-bounce@example.com');
      expect(
        (await prisma.order.findUniqueOrThrow({ where: { id: bounced } })).reminderSentAt,
      ).toBeNull();

      await reminders.sendDue();

      expect(sent.filter(({ to }) => to === 'bounce@example.com')).toHaveLength(1);
    });

    it('leaves out a fresh order, a far-off event and a refunded one', async () => {
      const soon = await eventStartingIn(20, 'Fresh Festival');
      const later = await eventStartingIn(72, 'Later Festival');

      await orderFor(soon, 'fresh@example.com', 1);
      await orderFor(later, 'later@example.com', 48);

      const refunded = await orderFor(soon, 'refunded@example.com', 48);

      await prisma.order.update({ where: { id: refunded }, data: { status: 'REFUNDED' } });
      await reminders.sendDue();

      expect(sent.map(({ to }) => to)).not.toEqual(expect.arrayContaining(['fresh@example.com']));
      expect(sent.map(({ to }) => to)).not.toContain('later@example.com');
      expect(sent.map(({ to }) => to)).not.toContain('refunded@example.com');
    });
  });
});
