import { randomUUID } from 'node:crypto';

import type { INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { CoreModule } from '#core/core.module.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { OutboxRetention } from '#core/outbox/outbox-retention.service.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

describe('the webhook inbox\u2019s retention', () => {
  let app: INestApplicationContext;

  const db = () => app.get(PrismaService);
  const retention = () => app.get(OutboxRetention);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CoreModule, OutboxWorkerModule],
    }).compile();

    app = await moduleRef.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const DAY = 24 * 60 * 60 * 1_000;

  const received = (status: string, processedAt: Date | null) =>
    db().webhookEvent.create({
      data: {
        provider: 'stripe',
        providerEventId: `evt_${randomUUID()}`,
        eventType: 'payment_intent.succeeded',
        status,
        processedAt,
      },
    });

  it('deletes a worked event past its retention, and keeps recent and unworked ones', async () => {
    const old = new Date(Date.now() - 100 * DAY);
    const [oldProcessed, oldIgnored, recent, unworked] = await Promise.all([
      received('PROCESSED', old),
      received('IGNORED', old),
      received('PROCESSED', new Date()),
      received('RECEIVED', null),
    ]);

    await retention().deleteFinishedWebhookEventsBefore(new Date(Date.now() - 90 * DAY));

    const left = await db().webhookEvent.findMany({
      where: { id: { in: [oldProcessed.id, oldIgnored.id, recent.id, unworked.id] } },
    });

    expect(left.map(({ id }) => id).sort()).toEqual([recent.id, unworked.id].sort());
  });
});
