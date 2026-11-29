import { isUuid } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

/** A contact's own fields, a mobile in E.164 or none, an address in lower case or none. */
export type ContactFields = {
  name: string;
  invited: number;
  phone: string | null;
  email: string | null;
  tags: string[];
};

export type ContactRow = ContactFields & { id: string };

const ROW = { id: true, name: true, invited: true, phone: true, email: true, tags: true } as const;

type Transaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

/**
 * An account's address book (decision 1126), owned by `contacts`. Every read and write names the
 * account, so one account's contacts are another's 404; the table is no tenant's or function's.
 */
@Injectable()
export class ContactsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** One account's changes at a time, so two adds can't pass the limit together. */
  async lock(transaction: Transaction, userId: string): Promise<void> {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`contacts:${userId}`}, 0))`;
  }

  inTransaction<Result>(work: (transaction: Transaction) => Promise<Result>): Promise<Result> {
    return this.prisma.$transaction(work);
  }

  list(userId: string, transaction?: Transaction): Promise<ContactRow[]> {
    return (transaction ?? this.prisma).contact.findMany({
      where: { userId },
      select: ROW,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  one(userId: string, id: string): Promise<ContactRow | null> {
    return isUuid(id)
      ? this.prisma.contact.findFirst({ where: { id, userId }, select: ROW })
      : Promise.resolve(null);
  }

  /** The account's own among these ids; another's, or none, are simply not there. */
  owned(userId: string, ids: readonly string[]): Promise<ContactRow[]> {
    return this.prisma.contact.findMany({
      where: { userId, id: { in: ids.filter(isUuid) } },
      select: ROW,
    });
  }

  count(transaction: Transaction, userId: string): Promise<number> {
    return transaction.contact.count({ where: { userId } });
  }

  create(transaction: Transaction, userId: string, fields: ContactFields): Promise<ContactRow> {
    return transaction.contact.create({ data: { userId, ...fields }, select: ROW });
  }

  createMany(
    transaction: Transaction,
    userId: string,
    rows: readonly ContactFields[],
  ): Promise<ContactRow[]> {
    return transaction.contact.createManyAndReturn({
      data: rows.map((fields) => ({ userId, ...fields })),
      select: ROW,
    });
  }

  /** The changed contact, or null when it isn't this account's. */
  async change(userId: string, id: string, fields: ContactFields): Promise<ContactRow | null> {
    if (!isUuid(id)) {
      return null;
    }

    const { count } = await this.prisma.contact.updateMany({ where: { id, userId }, data: fields });

    return count > 0 ? this.one(userId, id) : null;
  }

  async remove(userId: string, id: string): Promise<boolean> {
    if (!isUuid(id)) {
      return false;
    }

    const { count } = await this.prisma.contact.deleteMany({ where: { id, userId } });

    return count > 0;
  }
}
