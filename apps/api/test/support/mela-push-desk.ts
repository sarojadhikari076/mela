import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';

import { PrismaService } from '#core/database/prisma.service.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { Clock } from '#core/time/clock.js';

import {
  AccountsReaching,
  BuyerPushesHandler,
  BuyerPushFacts,
} from '../../src/modules/buyers/index.js';
import { PersonalPreferences } from '../../src/modules/identity/index.js';
import { Pushes, type OutgoingPush } from '../../src/modules/notifications/index.js';
import { DevicesRepository } from '../../src/modules/notifications/infrastructure/devices.repository.js';
import { OccasionReach } from '../../src/modules/occasions/index.js';

import type { Account } from './accounts.js';
import { FakeExpo, PushDesk } from './push-desk.js';

/** The topics Mela's pushes are heard from (decision 1050). */
const MELA_TOPICS = ['buyer.push', 'event.cancelled', 'issue.reporter_update'];

/**
 * Buyers' phones and the worker's Mela push handler, sending through a fake Expo (decision 1050):
 * register a phone as Mela would, then deliver what waits in the outbox through the handler's own
 * subscriptions, as the worker's registry would call them.
 */
export class MelaPushDesk {
  readonly expo = new FakeExpo();
  private readonly phones: PushDesk;

  constructor(private readonly app: () => INestApplication<App>) {
    this.phones = new PushDesk(app);
  }

  /** This account's phone in Mela, or in Mela Business when asked. */
  register = (account: Account, app: 'mobile' | 'business' = 'mobile') =>
    this.phones.register(account, { app });

  deliver = async (): Promise<OutgoingPush[]> => {
    const app = this.app();
    const strict = { strict: false };
    const prisma = app.get(PrismaService);
    const registry = new DomainEventRegistry();
    const handler = new BuyerPushesHandler(
      registry,
      new BuyerPushFacts(prisma),
      new AccountsReaching(prisma),
      app.get(PersonalPreferences, strict),
      new Pushes(app.get(DevicesRepository, strict), this.expo, app.get(Clock)),
      new OccasionReach(prisma, app.get(Clock)),
    );

    handler.onModuleInit();

    const events = await prisma.outboxEvent.findMany({
      where: { topic: { in: MELA_TOPICS } },
      orderBy: { createdAt: 'asc' },
    });

    await prisma.outboxEvent.deleteMany({ where: { id: { in: events.map(({ id }) => id) } } });
    this.expo.sent = [];

    for (const { topic, payload } of events) {
      for (const consume of registry.handlersFor(topic)) {
        await consume(payload);
      }
    }

    return this.expo.sent;
  };
}
