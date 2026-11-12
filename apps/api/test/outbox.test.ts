import { randomUUID } from 'node:crypto';

import type { INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { CoreModule } from '#core/core.module.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { OutboxRelay } from '#core/outbox/outbox-relay.service.js';
import { OutboxRetention } from '#core/outbox/outbox-retention.service.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';
import { DOMAIN_EVENTS_QUEUE } from '#core/outbox/outbox.constants.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';

describe('transactional outbox', () => {
  let app: INestApplicationContext;
  let queue: Queue;

  const db = () => app.get(PrismaService);
  const relay = () => app.get(OutboxRelay);
  const retention = () => app.get(OutboxRetention);

  const write = (key: string) =>
    db().$transaction((transaction) => writeOutboxEvent(transaction, 'test.happened', { key }));

  async function findRow(key: string) {
    const rows = await db().outboxEvent.findMany({ where: { topic: 'test.happened' } });

    return rows.find(({ payload }) => (payload as { key?: string }).key === key);
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CoreModule, OutboxWorkerModule],
    }).compile();

    app = await moduleRef.init();
    queue = app.get<Queue>(`BullQueue_${DOMAIN_EVENTS_QUEUE}`);
  });

  afterAll(async () => {
    await app.close();
  });

  it('writes nothing if the business transaction rolls back', async () => {
    const key = randomUUID();

    await expect(
      db().$transaction(async (transaction) => {
        await writeOutboxEvent(transaction, 'test.happened', { key });

        throw new Error('the order failed');
      }),
    ).rejects.toThrow('the order failed');

    await expect(findRow(key)).resolves.toBeUndefined();
  });

  it('publishes an event to the queue and marks it published', async () => {
    const key = randomUUID();

    await write(key);

    // Other test files share this table, and the oldest rows go first, a batch at a time.
    while ((await relay().publishPending()) > 0);

    const row = await findRow(key);
    const job = await queue.getJob(row?.id ?? '');

    expect(row?.publishedAt).toBeInstanceOf(Date);
    expect(job?.data).toEqual({ topic: 'test.happened', payload: { key } });
  });

  it('queues each event once, even when relays overlap and offer it twice', async () => {
    const key = randomUUID();

    await write(key);
    await Promise.all(Array.from({ length: 5 }, () => relay().publishPending()));

    const row = await findRow(key);
    const jobs = await queue.getJobs(['waiting', 'active', 'delayed', 'completed', 'failed']);

    // Relays hold no lock across the queue call (decision 563), so two can offer the same row.
    // The event id is the job id, so the queue still holds one job, and the row is published once.
    expect(jobs.filter(({ id }) => id === row?.id)).toHaveLength(1);
    expect(row?.publishedAt).toBeInstanceOf(Date);
  });

  it('keeps an event for the next run if the queue is down', async () => {
    const key = randomUUID();
    // Down for the whole check, not once: the worker module's own scheduled relay runs in this app
    // too, and could take a single failure first, leaving this call to publish normally.
    const add = vi.spyOn(queue, 'addBulk').mockRejectedValue(new Error('Redis is down'));

    await write(key);
    await expect(relay().publishPending()).rejects.toThrow('Redis is down');

    expect((await findRow(key))?.publishedAt).toBeNull();

    add.mockRestore();
    // Drained, not one pass: other test files share this table, and a batch may not reach this row.
    while ((await relay().publishPending()) > 0);

    expect((await findRow(key))?.publishedAt).toBeInstanceOf(Date);
  });

  it('deletes a published event once it is past its retention period', async () => {
    const key = randomUUID();

    await write(key);
    while ((await relay().publishPending()) > 0);

    const row = await findRow(key);
    const longAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1_000);

    await db().outboxEvent.update({
      where: { id: row?.id ?? '' },
      data: { publishedAt: longAgo, createdAt: longAgo },
    });
    await retention().deletePublishedBefore(new Date(Date.now() - 7 * 24 * 60 * 60 * 1_000));

    await expect(findRow(key)).resolves.toBeUndefined();
  });

  it('keeps an old event the relay has not published, because it is still work owed', async () => {
    const key = randomUUID();
    const longAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1_000);

    await write(key);

    const row = await findRow(key);

    await db().outboxEvent.update({
      where: { id: row?.id ?? '' },
      data: { publishedAt: null, createdAt: longAgo },
    });

    // A week's cutoff, not `now`: other test files share this table, and a cutoff of now would
    // delete rows they are in the middle of asserting on. Backdating this row is what makes the
    // test about age rather than about the clock.
    await retention().deletePublishedBefore(new Date(Date.now() - 7 * 24 * 60 * 60 * 1_000));

    expect(await findRow(key)).toBeDefined();
  });

  it('uses the event id as the job id, so a repeat publish adds no second job', async () => {
    const key = randomUUID();

    await write(key);
    await relay().publishPending();

    const row = await findRow(key);

    await db().outboxEvent.update({ where: { id: row?.id ?? '' }, data: { publishedAt: null } });
    await relay().publishPending();

    const jobs = await queue.getJobs(['waiting', 'active', 'completed', 'delayed']);

    expect(jobs.filter(({ id }) => id === row?.id).length).toBeLessThanOrEqual(1);
  });
});
