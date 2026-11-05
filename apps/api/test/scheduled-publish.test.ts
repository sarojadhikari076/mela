import type { INestApplication } from '@nestjs/common';
import type { EventView } from '@ticketpulse/contracts';
import { attentionListSchema, auditListSchema, eventSchema } from '@ticketpulse/contracts';
import { ClsService } from 'nestjs-cls';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AuditLog, SYSTEM_ACTOR } from '../src/core/audit/audit-log.js';
import { PrismaService } from '../src/core/database/prisma.service.js';
import { TenantContext } from '../src/core/tenancy/tenant-context.js';
import { Clock } from '../src/core/time/clock.js';
import { EventLifecycleService } from '../src/modules/catalog/application/event-lifecycle.service.js';
import { ScheduledPublisher } from '../src/modules/catalog/application/scheduled-publisher.js';
import { EventsService } from '../src/modules/events/index.js';

import {
  addMember,
  createAccount,
  connectPayouts,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

const details = {
  name: 'Scheduled Festival',
  description: 'By the river.',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  refundPolicy: 'UP_TO_7_DAYS',
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
};

const PUBLISH_AT = '2030-06-01T09:00:00.000Z';
const BEFORE = new Date('2030-06-01T08:59:00.000Z');
const AFTER = new Date('2030-06-01T09:00:30.000Z');

describe('scheduled publish', () => {
  let app: INestApplication<App>;
  let owner: Account;
  let finance: Account;
  let organizationId: string;
  let otherOwner: Account;
  let otherOrganizationId: string;

  const orgPath = () => `/v1/organizations/${organizationId}`;
  const eventPath = (id: string) => `${orgPath()}/events/${id}`;
  const schedulePath = (id: string) => `${eventPath(id)}/publish-schedule`;

  const send = (
    method: 'post' | 'patch' | 'delete',
    account: Account,
    path: string,
    version?: number,
  ) => {
    const call = request(app.getHttpServer())
      [method](path)
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN);

    return version === undefined ? call : call.set('If-Match', String(version));
  };

  const load = async (id: string) => {
    const response = await request(app.getHttpServer())
      .get(eventPath(id))
      .set('Cookie', owner.cookie)
      .expect(200);

    return eventSchema.parse(response.body);
  };

  const audited = async (id: string) => {
    const response = await request(app.getHttpServer())
      .get(`${orgPath()}/audit-log?category=EVENTS&pageSize=100`)
      .set('Cookie', owner.cookie)
      .expect(200);

    return auditListSchema.parse(response.body).items.filter(({ targetId }) => targetId === id);
  };

  const attention = async () => {
    const response = await request(app.getHttpServer())
      .get(`${orgPath()}/attention`)
      .set('Cookie', owner.cookie)
      .expect(200);

    return attentionListSchema.parse(response.body).items;
  };

  async function addTicket(id: string) {
    const category = await send('post', owner, `${eventPath(id)}/ticket-categories`)
      .send({ name: 'Tickets', description: '' })
      .expect(201);
    const ticket = await send('post', owner, `${eventPath(id)}/ticket-types`)
      .send({
        categoryId: (category.body as { id: string }).id,
        name: 'Standard',
        description: '',
        itemType: 'ADMISSION',
        saleMode: 'STANDALONE',
        visibility: 'PUBLIC',
        kind: 'PAID',
        priceMinor: 2000,
        currency: 'GBP',
        ownCapacity: 100,
        poolIds: [],
        salesStartsAt: null,
        salesEndsAt: null,
        validFrom: null,
        validUntil: null,
        releaseAfterId: null,
        minPerOrder: 1,
        maxPerOrder: 10,
        maxPerParent: null,
        minimumAge: null,
        parentIds: [],
        optionGroupIds: [],
        imageId: null,
      })
      .expect(201);

    return ticket.body as { id: string; version: number };
  }

  async function readyEvent(): Promise<EventView> {
    const created = await send('post', owner, `${orgPath()}/events`).send(details).expect(201);
    const { id } = eventSchema.parse(created.body);

    await addTicket(id);

    return load(id);
  }

  async function scheduled(publishAt = PUBLISH_AT): Promise<EventView> {
    const { id, version } = await readyEvent();
    const response = await send('post', owner, schedulePath(id), version)
      .send({ publishAt })
      .expect(200);

    return eventSchema.parse(response.body);
  }

  const runJobAt = async (now: Date) => {
    const clock = vi.spyOn(app.get(Clock), 'now').mockReturnValue(now);

    await app.get(ScheduledPublisher).publishDue();
    clock.mockRestore();
  };

  /** Leaves no due events behind for other tests' runs to pick up. */
  afterEach(() => {
    vi.restoreAllMocks();
  });

  beforeAll(async () => {
    app = await createHttpApp();
    owner = await createAccount(app);
    finance = await createAccount(app);
    otherOwner = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    await connectPayouts(app, organizationId);
    ({ id: otherOrganizationId } = await createOrganization(app, otherOwner));
    await addMember(app, organizationId, finance, 'finance');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('choosing a time', () => {
    it('keeps the event a draft, and records who scheduled it', async () => {
      const event = await scheduled();

      expect(event).toMatchObject({ status: 'DRAFT', publishAt: PUBLISH_AT });
      expect(await audited(event.id)).toMatchObject([
        { action: 'EVENT_PUBLISH_SCHEDULED', after: { publishAt: PUBLISH_AT } },
      ]);
    });

    it('can be moved, recording both times', async () => {
      const event = await scheduled();
      const later = '2030-06-02T09:00:00.000Z';

      await send('post', owner, schedulePath(event.id), event.version)
        .send({ publishAt: later })
        .expect(200);

      const [latest] = await audited(event.id);

      expect(latest).toMatchObject({
        before: { publishAt: PUBLISH_AT },
        after: { publishAt: later },
      });
    });

    it.each([
      ['the past', '2020-01-01T09:00:00.000Z'],
      ['after the event ends', '2030-07-05T09:00:00.000Z'],
    ])('refuses a time in %s', async (_name, publishAt) => {
      const { id, version } = await readyEvent();
      const response = await send('post', owner, schedulePath(id), version)
        .send({ publishAt })
        .expect(422);

      expect((response.body as { code: string }).code).toBe('EVENT_PUBLISH_TIME_INVALID');
      expect((await load(id)).publishAt).toBeNull();
    });

    it('refuses an event that could not publish now', async () => {
      const created = await send('post', owner, `${orgPath()}/events`).send(details).expect(201);
      const { id, version } = eventSchema.parse(created.body);

      await send('post', owner, schedulePath(id), version)
        .send({ publishAt: PUBLISH_AT })
        .expect(409);
    });

    it('refuses an event that is already published', async () => {
      const { id, version } = await readyEvent();
      const published = await send('post', owner, `${eventPath(id)}/publish`, version).expect(200);
      const current = eventSchema.parse(published.body).version;
      const scheduling = await send('post', owner, schedulePath(id), current)
        .send({ publishAt: PUBLISH_AT })
        .expect(409);
      const clearing = await send('delete', owner, schedulePath(id), current).expect(409);

      expect((scheduling.body as { code: string }).code).toBe('EVENT_ACTION_NOT_ALLOWED');
      expect((clearing.body as { code: string }).code).toBe('EVENT_ACTION_NOT_ALLOWED');
    });

    it('refuses in the write too, if the event was published after the check', async () => {
      const { id, version } = await readyEvent();
      const lifecycle = app.get(EventLifecycleService);
      const published = await send('post', owner, `${eventPath(id)}/publish`, version).expect(200);

      vi.spyOn(lifecycle, 'readiness').mockResolvedValueOnce({
        isReady: true,
        checks: [],
        actions: ['PUBLISH'],
      });

      await send('post', owner, schedulePath(id), eventSchema.parse(published.body).version)
        .send({ publishAt: PUBLISH_AT })
        .expect(409);

      expect((await load(id)).publishAt).toBeNull();
    });

    it('scopes the write to the organisation itself', async () => {
      const { id, version } = await readyEvent();

      await expect(
        app.get(ClsService).run(() => {
          app.get(TenantContext).enter(otherOrganizationId);
          app.get(AuditLog).enter(SYSTEM_ACTOR);

          return app
            .get(EventsService)
            .setPublishSchedule(id, String(version), new Date(PUBLISH_AT));
        }),
      ).rejects.toThrow();

      expect((await load(id)).publishAt).toBeNull();
    });

    it('needs the current version, and the right role', async () => {
      const { id, version } = await readyEvent();

      await send('post', owner, schedulePath(id)).send({ publishAt: PUBLISH_AT }).expect(428);
      await send('post', owner, schedulePath(id), version - 1)
        .send({ publishAt: PUBLISH_AT })
        .expect(409);
      await send('post', finance, schedulePath(id), version)
        .send({ publishAt: PUBLISH_AT })
        .expect(403);
    });

    it('never reaches another organisation', async () => {
      const { id, version } = await readyEvent();

      await send('post', otherOwner, schedulePath(id), version)
        .send({ publishAt: PUBLISH_AT })
        .expect(404);
    });

    it('can be withdrawn, and then nothing publishes', async () => {
      const event = await scheduled();
      const cleared = await send('delete', owner, schedulePath(event.id), event.version).expect(
        200,
      );

      expect(eventSchema.parse(cleared.body).publishAt).toBeNull();
      expect((await audited(event.id))[0]?.action).toBe('EVENT_PUBLISH_UNSCHEDULED');

      await runJobAt(AFTER);

      expect((await load(event.id)).status).toBe('DRAFT');
    });
  });

  describe('when the time comes', () => {
    it('waits until it is due', async () => {
      const { id } = await scheduled();

      await runJobAt(BEFORE);

      expect(await load(id)).toMatchObject({ status: 'DRAFT', publishAt: PUBLISH_AT });
    });

    it('publishes once, with no schedule left, and says it was automatic', async () => {
      const { id, version } = await scheduled();

      await runJobAt(AFTER);
      await runJobAt(AFTER);

      expect(await load(id)).toMatchObject({
        status: 'PUBLISHED',
        publishAt: null,
        version: version + 1,
      });

      const entries = await audited(id);

      expect(entries.map(({ action }) => action)).toEqual([
        'EVENT_PUBLISHED',
        'EVENT_PUBLISH_SCHEDULED',
      ]);
      expect(entries[0]?.actorName).toBe('TicketPulse');
    });

    it('stays a draft and asks for attention if it is no longer ready', async () => {
      const created = await send('post', owner, `${orgPath()}/events`).send(details).expect(201);
      const { id } = eventSchema.parse(created.body);
      const ticket = await addTicket(id);
      const { version } = await load(id);

      await send('post', owner, schedulePath(id), version)
        .send({ publishAt: PUBLISH_AT })
        .expect(200);
      await send('post', owner, `${eventPath(id)}/ticket-types/${ticket.id}/status`, ticket.version)
        .send({ status: 'PAUSED' })
        .expect(200);

      await runJobAt(AFTER);
      await runJobAt(AFTER);

      const failed = await load(id);

      expect(failed).toMatchObject({ status: 'DRAFT', publishAt: null });
      expect(failed.publishFailedAt).toBe(AFTER.toISOString());
      expect(await audited(id)).toMatchObject([
        {
          action: 'EVENT_PUBLISH_FAILED',
          actorName: 'TicketPulse',
          after: { missing: 'SELLABLE_TICKET' },
        },
        { action: 'EVENT_PUBLISH_SCHEDULED' },
      ]);
      expect(await attention()).toContainEqual(
        expect.objectContaining({ kind: 'PUBLISH_FAILED', eventId: id, ticketTypeId: null }),
      );

      await send('delete', owner, schedulePath(id), failed.version).expect(200);

      expect((await load(id)).publishFailedAt).toBeNull();
      expect((await attention()).some(({ eventId }) => eventId === id)).toBe(false);
    });

    it('stays a draft if payouts stopped after it was scheduled', async () => {
      const created = await send('post', owner, `${orgPath()}/events`).send(details).expect(201);
      const { id } = eventSchema.parse(created.body);

      await addTicket(id);

      const { version } = await load(id);

      await send('post', owner, schedulePath(id), version)
        .send({ publishAt: PUBLISH_AT })
        .expect(200);
      const prisma = app.get(PrismaService);

      await prisma.paymentAccount.update({
        where: { organizationId },
        data: { chargesEnabled: false },
      });

      try {
        await runJobAt(AFTER);
      } finally {
        await prisma.paymentAccount.update({
          where: { organizationId },
          data: { chargesEnabled: true },
        });
      }

      expect(await load(id)).toMatchObject({ status: 'DRAFT', publishAt: null });
      expect(await audited(id)).toMatchObject([
        { action: 'EVENT_PUBLISH_FAILED', after: { missing: 'PAYOUTS' } },
        { action: 'EVENT_PUBLISH_SCHEDULED' },
      ]);
    });

    it('lets a change made since the job looked win', async () => {
      const { id, version } = await scheduled();
      const service = app.get(EventsService);
      const list = service.listDuePublishes.bind(service);

      vi.spyOn(service, 'listDuePublishes').mockImplementationOnce(async (...args) => {
        const due = await list(...args);

        await send('delete', owner, schedulePath(id), version).expect(200);

        return due;
      });

      await runJobAt(AFTER);

      expect((await load(id)).status).toBe('DRAFT');
    });

    it('carries on after one event fails', async () => {
      const first = await scheduled();
      const second = await scheduled();
      const service = app.get(EventsService);
      const transition = service.transition.bind(service);

      vi.spyOn(service, 'transition').mockImplementation((id, ...rest) =>
        id === first.id ? Promise.reject(new Error('broken')) : transition(id, ...rest),
      );

      await runJobAt(AFTER);

      expect((await load(first.id)).status).toBe('DRAFT');
      expect((await load(second.id)).status).toBe('PUBLISHED');

      vi.restoreAllMocks();
      await runJobAt(AFTER);

      expect((await load(first.id)).status).toBe('PUBLISHED');
    });
  });

  describe('other actions', () => {
    it.each(['publish', 'archive'])('%s settles the schedule', async (action) => {
      const { id, version } = await scheduled();

      await send('post', owner, `${eventPath(id)}/${action}`, version).expect(200);

      expect((await load(id)).publishAt).toBeNull();
    });

    it('a copy does not inherit the schedule', async () => {
      const { id } = await scheduled();
      const copy = await send('post', owner, `${eventPath(id)}/duplicate`)
        .send({ name: 'Scheduled Again', startsAt: '2031-07-02T15:00:00.000Z' })
        .expect(201);

      expect(eventSchema.parse(copy.body).publishAt).toBeNull();
    });
  });
});
