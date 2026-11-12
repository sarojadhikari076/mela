import type { PlatformQueue, PlatformSystem } from '@mela/contracts';
import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { HealthService } from '#core/health/health.service.js';

import { redactFailure } from '../domain/redact.js';

/** BullMQ's default prefix. Every queue keeps a `meta` hash, which is how they're found. */
const QUEUE_META = 'bull:*:meta';
const SCAN_COUNT = 100;
const FAILURES_PER_QUEUE = 5;
const RECENT_FAILURES = 15;

/**
 * What the developer view shows: health, configuration with no secrets, the database and every
 * background queue. Queues are found in Redis rather than listed by hand, so a new one appears here
 * by itself.
 */
@Injectable()
export class PlatformSystemService implements OnApplicationShutdown {
  private connection: Redis | null = null;
  private readonly queues = new Map<string, Queue>();

  constructor(
    private readonly env: EnvService,
    private readonly prisma: PrismaService,
    private readonly health: HealthService,
  ) {}

  /** After the server has closed, so a console request under way still reads the queues. */
  async onApplicationShutdown(): Promise<void> {
    await Promise.all([...this.queues.values()].map((queue) => queue.close()));
    this.connection?.disconnect();
  }

  async describe(): Promise<PlatformSystem> {
    const [readiness, database, outbox, queues] = await Promise.all([
      this.health.readiness(),
      this.database(),
      this.outbox(),
      this.queueNames()
        .then((names) => Promise.all(names.map((name) => this.describeQueue(name))))
        .catch(() => []),
    ]);

    return {
      readiness,
      environment: this.environment(),
      database,
      outbox,
      queues: queues.map(({ queue }) => queue),
      recentFailures: queues
        .flatMap(({ failures }) => failures)
        .toSorted((a, b) => (b.failedAt ?? '').localeCompare(a.failedAt ?? ''))
        .slice(0, RECENT_FAILURES),
    };
  }

  /** Puts a queue's failed jobs back to run again. Returns how many there were. */
  async retryFailed(name: string): Promise<number | null> {
    if (!(await this.queueNames()).includes(name)) {
      return null;
    }

    const queue = this.queue(name);
    const failed = await queue.getFailedCount();

    if (failed > 0) {
      await queue.retryJobs({ state: 'failed' });
    }

    return failed;
  }

  private environment(): PlatformSystem['environment'] {
    const stripeKey = this.env.get('STRIPE_SECRET_KEY') ?? '';

    return {
      release: this.env.get('RELEASE'),
      nodeVersion: process.version,
      nodeEnv: this.env.get('NODE_ENV'),
      uptimeSeconds: Math.round(process.uptime()),
      stripe: stripeKey.includes('_live_') ? 'live' : stripeKey ? 'test' : 'off',
      // The same test `EmailSender` makes: Resend wherever there is a key (decision 302).
      email: this.env.get('RESEND_API_KEY') ? 'resend' : 'mailpit',
      twoFactorRequired: this.env.get('TWO_FACTOR_REQUIRED') === 'on',
      rateLimits: this.env.get('RATE_LIMITS') === 'on',
      googleSignIn: Boolean(this.env.get('GOOGLE_CLIENT_ID')),
      appleSignIn: Boolean(this.env.get('APPLE_CLIENT_ID')),
    };
  }

  private async database(): Promise<PlatformSystem['database']> {
    try {
      const [[size], [migrations]] = await Promise.all([
        this.prisma.$queryRaw<
          [{ size: bigint }]
        >`SELECT pg_database_size(current_database()) AS size`,
        this.prisma.$queryRaw<[{ count: bigint; latest: string | null }]>`
          SELECT count(*) AS count, max(migration_name) AS latest
          FROM _prisma_migrations WHERE finished_at IS NOT NULL`,
      ]);

      return {
        sizeBytes: Number(size.size),
        migrations: Number(migrations.count),
        latestMigration: migrations.latest,
      };
    } catch {
      return { sizeBytes: 0, migrations: 0, latestMigration: null };
    }
  }

  private async outbox(): Promise<PlatformSystem['outbox']> {
    const [pending, oldest] = await Promise.all([
      this.prisma.outboxEvent.count({ where: { publishedAt: null } }),
      this.prisma.outboxEvent.findFirst({
        where: { publishedAt: null },
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true },
      }),
    ]);

    return { pending, oldestPendingAt: oldest?.createdAt.toISOString() ?? null };
  }

  private async describeQueue(name: string) {
    const queue = this.queue(name);
    const [counts, schedulers, failed] = await Promise.all([
      queue.getJobCounts('waiting', 'active', 'delayed', 'failed', 'completed'),
      queue.getJobSchedulers(),
      queue.getFailed(0, FAILURES_PER_QUEUE - 1),
    ]);

    const described: PlatformQueue = {
      name,
      waiting: counts.waiting ?? 0,
      active: counts.active ?? 0,
      delayed: counts.delayed ?? 0,
      failed: counts.failed ?? 0,
      completed: counts.completed ?? 0,
      repeatable: schedulers.map((scheduler) => ({
        name: scheduler.name,
        every: scheduler.every ? describeEvery(scheduler.every) : (scheduler.pattern ?? 'once'),
      })),
    };

    return {
      queue: described,
      failures: failed.map((job) => ({
        queue: name,
        id: job.id ?? '',
        name: job.name,
        reason: redactFailure(job.failedReason || 'No reason recorded'),
        attempts: job.attemptsMade,
        failedAt: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
      })),
    };
  }

  private async queueNames(): Promise<string[]> {
    const redis = this.redis();
    const names = new Set<string>();
    let cursor = '0';

    do {
      const [next, keys] = await redis.scan(cursor, 'MATCH', QUEUE_META, 'COUNT', SCAN_COUNT);

      cursor = next;
      keys.forEach((key) => names.add(key.slice('bull:'.length, -':meta'.length)));
    } while (cursor !== '0');

    return [...names].toSorted();
  }

  private queue(name: string): Queue {
    const existing = this.queues.get(name);

    if (existing) {
      return existing;
    }

    // One shared connection, which closing a queue leaves open (BullMQ's connection guide).
    const queue = new Queue(name, { connection: this.redis() });

    this.queues.set(name, queue);

    return queue;
  }

  private redis(): Redis {
    this.connection ??= new Redis(this.env.get('REDIS_URL'), { maxRetriesPerRequest: null });

    return this.connection;
  }
}

/** "5 s", "10 min" or "24 h", for how often a timed job runs. */
function describeEvery(milliseconds: number): string {
  const seconds = Math.round(milliseconds / 1000);

  if (seconds < 60) {
    return `${String(seconds)} s`;
  }

  const minutes = Math.round(seconds / 60);

  return minutes < 60 ? `${String(minutes)} min` : `${String(Math.round(minutes / 60))} h`;
}
