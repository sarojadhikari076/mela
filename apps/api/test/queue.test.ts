import { BullModule, InjectQueue, Processor } from '@nestjs/bullmq';
import type { INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as Sentry from '@sentry/nestjs';
import { Queue, QueueEvents, UnrecoverableError, type Job } from 'bullmq';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CoreModule } from '#core/core.module.js';
import { HeartbeatWorkerModule } from '#core/heartbeat/heartbeat-worker.module.js';
import { HEARTBEAT_KEY, HEARTBEAT_QUEUE } from '#core/heartbeat/heartbeat.constants.js';
import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

// Kept real, so the processors are the ones the worker runs, with one call under observation.
vi.mock('@sentry/nestjs', { spy: true });

const TEST_QUEUE = 'phase-0-proof';

type ProofJob =
  | { behaviour: 'succeed' }
  | { behaviour: 'fail-times'; times: number }
  | { behaviour: 'always-fail' }
  | { behaviour: 'unrecoverable' }
  | { behaviour: 'wait-for-release' };

/** Lets a test hold a job mid-flight, without using a real sleep. */
function createGate() {
  return {
    started: Promise.withResolvers<undefined>(),
    release: Promise.withResolvers<undefined>(),
  };
}

let gate = createGate();

@Processor(TEST_QUEUE)
class ProofProcessor extends ReportingWorkerHost {
  async process(job: Job<ProofJob>): Promise<string> {
    const { data } = job;

    if (data.behaviour === 'always-fail') {
      throw new Error('this job always fails');
    }
    // What BullMQ itself throws for a job that stalled past its limit: failed for good, however
    // many attempts are left.
    if (data.behaviour === 'unrecoverable') {
      throw new UnrecoverableError('job stalled more than allowable limit');
    }
    if (data.behaviour === 'fail-times' && job.attemptsMade < data.times) {
      throw new Error(`failing attempt ${job.attemptsMade + 1}`);
    }
    if (data.behaviour === 'wait-for-release') {
      gate.started.resolve(undefined);
      await gate.release.promise;
    }

    return 'done';
  }
}

class QueueProbe {
  constructor(@InjectQueue(TEST_QUEUE) readonly queue: Queue) {}
}

describe('BullMQ jobs on real Redis', () => {
  let app: INestApplicationContext;
  let queue: Queue;
  let events: QueueEvents;

  async function createApp(): Promise<INestApplicationContext> {
    const moduleRef = await Test.createTestingModule({
      imports: [CoreModule, HeartbeatWorkerModule, BullModule.registerQueue({ name: TEST_QUEUE })],
      providers: [ProofProcessor, QueueProbe],
    }).compile();

    return moduleRef.init();
  }

  beforeAll(async () => {
    app = await createApp();
    queue = app.get(QueueProbe).queue;
    events = new QueueEvents(TEST_QUEUE, { connection: queue.opts.connection });
    await events.waitUntilReady();
  });

  afterAll(async () => {
    await events.close();
    await app.close();
  });

  beforeEach(() => {
    gate = createGate();
  });

  it('applies the shared retry and retention defaults to every job', async () => {
    const job = await queue.add('defaults', { behaviour: 'succeed' });

    expect(job.opts).toMatchObject({
      attempts: 5,
      backoff: { type: 'exponential', delay: 1_000 },
      // Bounded, not `false`. Redis runs `noeviction`, so a failed set that is never trimmed
      // fills the instance and takes the queue down rather than degrading; a week and a ceiling
      // keep the diagnosis and lose the outage. `ReportingWorkerHost` has already reported the
      // last attempt to Sentry by then, so nothing depends on the record itself.
      removeOnFail: { age: 7 * 24 * 60 * 60, count: 10_000 },
    });

    await job.waitUntilFinished(events);
  });

  it('runs a job from the queue to completion', async () => {
    const job = await queue.add('succeed', { behaviour: 'succeed' });

    await expect(job.waitUntilFinished(events)).resolves.toBe('done');
  });

  it('retries with backoff until the job succeeds', async () => {
    const job = await queue.add(
      'retry',
      { behaviour: 'fail-times', times: 2 },
      { attempts: 3, backoff: { type: 'fixed', delay: 10 } },
    );

    await expect(job.waitUntilFinished(events)).resolves.toBe('done');

    const finished = await queue.getJob(job.id ?? '');

    expect(finished?.attemptsMade).toBe(3);
  });

  it('keeps an exhausted job visible in the failed set, as a dead-letter record', async () => {
    const job = await queue.add(
      'dead-letter',
      { behaviour: 'always-fail' },
      { attempts: 2, backoff: { type: 'fixed', delay: 10 } },
    );

    await expect(job.waitUntilFinished(events)).rejects.toThrow('this job always fails');

    const failed = await queue.getFailed();

    expect(failed.map(({ id }) => id)).toContain(job.id);
  });

  it('reports a job that has run out of retries, so a person hears about it', async () => {
    const captured = vi.mocked(Sentry.captureException);

    captured.mockClear();

    const job = await queue.add(
      'reported',
      { behaviour: 'always-fail' },
      { attempts: 2, backoff: { type: 'fixed', delay: 10 } },
    );

    await expect(job.waitUntilFinished(events)).rejects.toThrow('this job always fails');
    await vi.waitFor(() => {
      expect(captured).toHaveBeenCalledTimes(1);
    });

    expect(captured.mock.calls[0]?.[1]).toEqual({
      tags: { job: 'reported', queue: TEST_QUEUE },
    });
  });

  it('reports a job that fails for good before its attempts run out, as a stalled one does', async () => {
    const captured = vi.mocked(Sentry.captureException);

    captured.mockClear();

    const job = await queue.add(
      'given-up',
      { behaviour: 'unrecoverable' },
      { attempts: 5, backoff: { type: 'fixed', delay: 10 } },
    );

    await expect(job.waitUntilFinished(events)).rejects.toThrow('stalled more than allowable');
    await vi.waitFor(() => {
      expect(captured).toHaveBeenCalledTimes(1);
    });

    expect(captured.mock.calls[0]?.[1]).toEqual({ tags: { job: 'given-up', queue: TEST_QUEUE } });
  });

  it('reports nothing for a job that fails once and then succeeds', async () => {
    const captured = vi.mocked(Sentry.captureException);

    captured.mockClear();

    const job = await queue.add(
      'recovered',
      { behaviour: 'fail-times', times: 1 },
      { attempts: 3, backoff: { type: 'fixed', delay: 10 } },
    );

    await expect(job.waitUntilFinished(events)).resolves.toBe('done');

    expect(captured).not.toHaveBeenCalled();
  });

  it('holds a delayed job until its delay has passed', async () => {
    const delay = 200;
    const job = await queue.add('delayed', { behaviour: 'succeed' }, { delay });

    await expect(job.getState()).resolves.toBe('delayed');
    await job.waitUntilFinished(events);

    const finished = await queue.getJob(job.id ?? '');

    expect((finished?.processedOn ?? 0) - job.timestamp).toBeGreaterThanOrEqual(delay);
  });

  it('records the worker heartbeat on a schedule', async () => {
    const heartbeatQueue = app.get<Queue>(`BullQueue_${HEARTBEAT_QUEUE}`);
    const redis = await heartbeatQueue.getBackend().client;

    await vi.waitFor(
      async () => {
        await expect(redis.get(HEARTBEAT_KEY)).resolves.toMatch(/^\d{4}-\d{2}-\d{2}T/);
      },
      { timeout: 10_000, interval: 50 },
    );
  });

  it('finishes a running job before a graceful shutdown completes', async () => {
    const stoppingApp = await createApp();

    // Leaves the app under test as the only worker that can take the job.
    await app.get(ProofProcessor).worker.pause();

    const { id = '' } = await queue.add('graceful', { behaviour: 'wait-for-release' });

    await gate.started.promise;

    const closing = stoppingApp.close();
    gate.release.resolve(undefined);
    await closing;

    const finished = await queue.getJob(id);

    await expect(finished?.getState()).resolves.toBe('completed');
    expect(finished?.returnvalue).toBe('done');

    await app.get(ProofProcessor).worker.resume();
  });
});
