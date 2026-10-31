import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { DependencyStatus, Readiness } from '@ticketpulse/contracts';
import { Queue } from 'bullmq';

import { EnvService } from '../config/env.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { HEARTBEAT_KEY, HEARTBEAT_QUEUE } from '../heartbeat/heartbeat.constants.js';

const CHECK_TIMEOUT_MS = 2_000;

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
    @InjectQueue(HEARTBEAT_QUEUE) private readonly heartbeatQueue: Queue,
  ) {}

  async readiness(): Promise<Readiness> {
    const [database, { redis, lastHeartbeatAt }] = await Promise.all([
      this.checkDatabase(),
      this.checkRedis(),
    ]);

    return {
      // The API can still sell tickets while the worker restarts, so the worker
      // is reported here without taking the instance out of rotation.
      status: database === 'up' && redis === 'up' ? 'ready' : 'unavailable',
      version: this.env.get('RELEASE'),
      checkedAt: new Date().toISOString(),
      checks: { database, redis },
      worker: { status: lastHeartbeatAt ? 'running' : 'stopped', lastHeartbeatAt },
    };
  }

  private async checkDatabase(): Promise<DependencyStatus> {
    try {
      await withTimeout(this.prisma.$queryRaw`SELECT 1`);
      return 'up';
    } catch {
      return 'down';
    }
  }

  private async checkRedis(): Promise<{
    redis: DependencyStatus;
    lastHeartbeatAt: string | null;
  }> {
    try {
      const lastHeartbeatAt = await withTimeout(this.readHeartbeat());
      return { redis: 'up', lastHeartbeatAt };
    } catch {
      return { redis: 'down', lastHeartbeatAt: null };
    }
  }

  private async readHeartbeat(): Promise<string | null> {
    const redis = await this.heartbeatQueue.getBackend().client;

    return redis.get(HEARTBEAT_KEY);
  }
}

/** BullMQ's connection queues commands while Redis is away, so a check could otherwise hang. */
function withTimeout<T>(check: PromiseLike<T>): Promise<T> {
  const timeout = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(new Error('Health check timed out'));
    }, CHECK_TIMEOUT_MS).unref();
  });

  return Promise.race([check, timeout]);
}
