import { randomUUID } from 'node:crypto';

import type { RegisterDevice } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { PersonalPreferences } from '../../src/modules/identity/index.js';
import {
  Pushes,
  PushTransport,
  type OutgoingPush,
  type PushOutcome,
} from '../../src/modules/notifications/index.js';
import { DevicesRepository } from '../../src/modules/notifications/infrastructure/devices.repository.js';
import { StaffPushesHandler } from '../../src/modules/organizations/application/staff-pushes.handler.js';
import { MembersRepository } from '../../src/modules/organizations/infrastructure/members.repository.js';
import { OrganizationsRepository } from '../../src/modules/organizations/infrastructure/organizations.repository.js';
import { STAFF_PUSH_TOPIC } from '../../src/modules/organizations/infrastructure/staff-pushes.js';

import { DASHBOARD_ORIGIN, type Account } from './accounts.js';
import { NO_REGISTRY } from './handlers.js';

/** Expo, as far as the handler can tell: what was sent, and which tokens it calls dead. */
export class FakeExpo extends PushTransport {
  readonly name = 'EXPO';
  sent: OutgoingPush[] = [];
  readonly dead = new Set<string>();

  send(pushes: OutgoingPush[]): Promise<PushOutcome> {
    this.sent.push(...pushes);

    return Promise.resolve({
      deadTokens: pushes.map(({ to }) => to).filter((to) => this.dead.has(to)),
    });
  }
}

export const pushTokenOf = () => `ExponentPushToken[${randomUUID()}]`;

/** The pushes that reached one person's phones. */
export const pushesTo = (pushes: readonly OutgoingPush[], account: Account) =>
  pushes.filter(({ data }) => data.userId === account.id);

/**
 * The team's phones and the worker's push handler, sending through a fake Expo (decision 1001):
 * register a phone as its person would, then deliver what waits in the outbox. Methods are arrows.
 */
export class PushDesk {
  readonly expo = new FakeExpo();

  constructor(private readonly app: () => INestApplication<App>) {}

  register = (account: Account, device: Partial<RegisterDevice> = {}) =>
    request(this.app().getHttpServer())
      .post('/v1/me/devices')
      .set('Cookie', account.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send({
        app: 'business',
        platform: 'ios',
        pushToken: pushTokenOf(),
        language: 'en',
        ...device,
      });

  private readonly handler = (): StaffPushesHandler => {
    const app = this.app();
    const strict = { strict: false };

    return new StaffPushesHandler(
      NO_REGISTRY,
      app.get(OrganizationsRepository, strict),
      app.get(MembersRepository, strict),
      app.get(PersonalPreferences, strict),
      new Pushes(app.get(DevicesRepository, strict), this.expo, app.get(Clock)),
    );
  };

  /** Delivers the pushes waiting in the outbox, as the worker would, and says what reached Expo. */
  deliver = async (): Promise<OutgoingPush[]> => {
    const prisma = this.app().get(PrismaService);
    const events = await prisma.outboxEvent.findMany({
      where: { topic: STAFF_PUSH_TOPIC },
      orderBy: { createdAt: 'asc' },
    });

    await prisma.outboxEvent.deleteMany({ where: { id: { in: events.map(({ id }) => id) } } });
    this.expo.sent = [];

    for (const { payload } of events) {
      await this.handler().send(payload);
    }

    return this.expo.sent;
  };
}
