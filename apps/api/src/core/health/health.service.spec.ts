import type { Queue } from 'bullmq';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { EnvService } from '../config/env.service.js';
import type { PrismaService } from '../database/prisma.service.js';

import { HealthService } from './health.service.js';

const env = { get: () => 'test-release' } as unknown as EnvService;

type HealthServiceArgs = {
  query?: () => Promise<unknown>;
  redisGet?: () => Promise<string | null>;
};

function healthService({
  query = () => Promise.resolve([{ '?column?': 1 }]),
  redisGet = () => Promise.resolve(null),
}: HealthServiceArgs): HealthService {
  const prisma = { $queryRaw: query } as unknown as PrismaService;
  const queue = {
    getBackend: () => ({ client: Promise.resolve({ get: redisGet }) }),
  } as unknown as Queue;

  return new HealthService(prisma, env, queue);
}

describe('HealthService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is ready when the database and Redis both answer', async () => {
    const heartbeat = '2026-10-31T12:00:00.000Z';
    const readiness = await healthService({
      redisGet: () => Promise.resolve(heartbeat),
    }).readiness();

    expect(readiness).toMatchObject({
      status: 'ready',
      version: 'test-release',
      checks: { database: 'up', redis: 'up' },
      worker: { status: 'running', lastHeartbeatAt: heartbeat },
    });
  });

  it('stays ready with the worker stopped, because the API can still sell', async () => {
    const readiness = await healthService({}).readiness();

    expect(readiness.status).toBe('ready');
    expect(readiness.worker).toEqual({ status: 'stopped', lastHeartbeatAt: null });
  });

  it('is unavailable when the database fails', async () => {
    const readiness = await healthService({
      query: () => Promise.reject(new Error('connection refused')),
    }).readiness();

    expect(readiness.status).toBe('unavailable');
    expect(readiness.checks).toEqual({ database: 'down', redis: 'up' });
  });

  it('reports Redis as down instead of hanging when it stops answering', async () => {
    const readiness = healthService({
      redisGet: () => new Promise(() => undefined),
    }).readiness();

    await vi.advanceTimersByTimeAsync(2_000);

    await expect(readiness).resolves.toMatchObject({
      status: 'unavailable',
      checks: { database: 'up', redis: 'down' },
    });
  });

  it('reports the database as down instead of hanging when it stops answering', async () => {
    const readiness = healthService({
      query: () => new Promise(() => undefined),
    }).readiness();

    await vi.advanceTimersByTimeAsync(2_000);

    await expect(readiness).resolves.toMatchObject({
      status: 'unavailable',
      checks: { database: 'down', redis: 'up' },
    });
  });
});
