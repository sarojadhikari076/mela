import { randomUUID } from 'node:crypto';

import { Injectable, type INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Transactional, TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { CoreModule } from '../src/core/core.module.js';
import { PrismaService } from '../src/core/database/prisma.service.js';

function verificationRow(identifier: string) {
  return { identifier, value: 'test', expiresAt: new Date('2030-01-01T00:00:00Z') };
}

@Injectable()
class AuditWriter {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma<PrismaService>>,
  ) {}

  async write(identifier: string): Promise<void> {
    await this.txHost.tx.verification.create({ data: verificationRow(identifier) });
  }
}

type WriteBothArgs = { thenFail: boolean };

@Injectable()
class UnitOfWork {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterPrisma<PrismaService>>,
    private readonly audit: AuditWriter,
  ) {}

  /** Two services writing through the shared transaction context, the way checkout will. */
  @Transactional()
  async writeBoth(identifier: string, options: WriteBothArgs): Promise<void> {
    await this.txHost.tx.verification.create({ data: verificationRow(identifier) });
    await this.audit.write(identifier);

    if (options.thenFail) {
      throw new Error('fail after both writes');
    }
  }

  @Transactional()
  async backendIds(): Promise<number[]> {
    const ids: number[] = [];

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const [row] = await this.txHost.tx.$queryRaw<
        { pid: number }[]
      >`SELECT pg_backend_pid() AS pid`;
      ids.push(row?.pid ?? -1);
    }

    return ids;
  }

  /** A read-modify-write that is only correct if the advisory lock really serialises it. */
  @Transactional()
  async incrementUnderLock(lockKey: number, identifier: string): Promise<void> {
    await this.txHost.tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey})`;

    const row = await this.txHost.tx.verification.findFirstOrThrow({ where: { identifier } });

    await this.txHost.tx.verification.update({
      where: { id: row.id },
      data: { value: String(Number(row.value) + 1) },
    });
  }
}

describe('Prisma through PgBouncer in transaction mode', () => {
  let app: INestApplicationContext;
  let prisma: PrismaService;
  let unitOfWork: UnitOfWork;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CoreModule],
      providers: [AuditWriter, UnitOfWork],
    }).compile();

    app = await moduleRef.init();
    prisma = app.get(PrismaService);
    unitOfWork = app.get(UnitOfWork);
  });

  afterAll(async () => {
    await app.close();
  });

  it('commits writes from two services as one unit', async () => {
    const identifier = randomUUID();

    await unitOfWork.writeBoth(identifier, { thenFail: false });

    await expect(prisma.verification.count({ where: { identifier } })).resolves.toBe(2);
  });

  it('rolls back every write when the unit of work fails', async () => {
    const identifier = randomUUID();

    await expect(unitOfWork.writeBoth(identifier, { thenFail: true })).rejects.toThrow(
      'fail after both writes',
    );

    await expect(prisma.verification.count({ where: { identifier } })).resolves.toBe(0);
  });

  it('holds one server connection for the whole of a transaction', async () => {
    const ids = await unitOfWork.backendIds();

    expect(new Set(ids).size).toBe(1);
  });

  it('survives repeated parallel queries, the classic prepared-statement failure', async () => {
    const queries = Array.from({ length: 200 }, (_, index) => {
      return prisma.$queryRaw<{ value: number }[]>`SELECT ${index}::int AS value`;
    });

    const results = await Promise.all(queries);

    expect(results.map(([row]) => row?.value)).toEqual(queries.map((_, index) => index));
  });

  it('serialises concurrent transactions with an advisory lock', async () => {
    const identifier = randomUUID();
    const lockKey = 424_242;
    const parallelWriters = 25;

    await prisma.verification.create({ data: { ...verificationRow(identifier), value: '0' } });

    await Promise.all(
      Array.from({ length: parallelWriters }, () =>
        unitOfWork.incrementUnderLock(lockKey, identifier),
      ),
    );

    const row = await prisma.verification.findFirstOrThrow({ where: { identifier } });

    expect(Number(row.value)).toBe(parallelWriters);
  });
});
