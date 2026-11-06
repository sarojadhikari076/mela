import { Injectable } from '@nestjs/common';
import type {
  ExportPromoCodesQuery,
  ListPromoCodesQuery,
  PromoBatchInput,
  PromoCodeInput,
  PromoDiscountType,
  PromoState,
} from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';

import { isForeignKeyViolation, isUniqueViolation } from '#core/database/prisma-errors.js';
import { pageWindow } from '#core/http/pagination.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import { generateCodes } from '../domain/promo-batch.js';
import {
  PromoCodeTakenError,
  PromoLimitTooLowError,
  PromoTicketNotInEventError,
} from '../domain/promo-errors.js';

const WITH_TICKETS = { tickets: { select: { ticketTypeId: true } } } as const;
const WITHIN_LIMIT_CONSTRAINT = 'promo_code_uses_within_limit';
/** Eight random characters rarely clash, so this only covers a very unlucky run. */
const GENERATION_ATTEMPTS = 3;
const EXPORT_LIMIT = 50_000;

export type PromoCodeRecord = {
  id: string;
  code: string;
  discountType: PromoDiscountType;
  value: number;
  currency: string;
  ticketTypeIds: string[];
  startsAt: Date | null;
  endsAt: Date | null;
  maxUses: number | null;
  maxPerCustomer: number | null;
  isActive: boolean;
  used: number;
  batchName: string | null;
  version: number;
};

type PromoCodeRow = Omit<PromoCodeRecord, 'ticketTypeIds'> & {
  tickets: { ticketTypeId: string }[];
};

function toRecord({ tickets, ...row }: PromoCodeRow): PromoCodeRecord {
  const { id, code, discountType, value, currency, startsAt, endsAt } = row;
  const { maxUses, maxPerCustomer, isActive, used, batchName, version } = row;

  return {
    id,
    code,
    discountType,
    value,
    currency,
    startsAt,
    endsAt,
    maxUses,
    maxPerCustomer,
    isActive,
    used,
    batchName,
    version,
    ticketTypeIds: tickets.map(({ ticketTypeId }) => ticketTypeId),
  };
}

const toDate = (value: string | null) => (value === null ? null : new Date(value));

type PromoTerms = Omit<PromoCodeInput, 'code'>;

type UpdateTermsArgs = {
  id: string;
  version: number;
  input: PromoCodeInput;
  /** True when the code, the discount type or the value moves, which used codes forbid. */
  changesTerms: boolean;
};

function termsColumns(input: PromoTerms) {
  const { discountType, value, currency, maxUses, maxPerCustomer, isActive } = input;

  return {
    discountType,
    value,
    currency,
    maxUses,
    maxPerCustomer,
    isActive,
    startsAt: toDate(input.startsAt),
    endsAt: toDate(input.endsAt),
  };
}

const columnsOf = (input: PromoCodeInput) => ({ ...termsColumns(input), code: input.code });

/** The same order as `promoState`, so a filter and a code's label can't disagree. */
function stateFilter(
  state: PromoState,
  now: Date,
  maxUses: Prisma.FieldRef<'PromoCode', 'Int'>,
): Prisma.PromoCodeWhereInput {
  const notEnded = { OR: [{ endsAt: null }, { endsAt: { gt: now } }] };
  const notUsedUp = { OR: [{ maxUses: null }, { used: { lt: maxUses } }] };

  switch (state) {
    case 'PAUSED':
      return { isActive: false };
    case 'ENDED':
      return { isActive: true, endsAt: { lte: now } };
    case 'USED_UP':
      return { isActive: true, used: { gte: maxUses }, AND: [notEnded] };
    case 'SCHEDULED':
      return { isActive: true, startsAt: { gt: now }, AND: [notEnded, notUsedUp] };
    case 'ACTIVE':
      return {
        isActive: true,
        AND: [notEnded, notUsedUp, { OR: [{ startsAt: null }, { startsAt: { lte: now } }] }],
      };
  }
}

/**
 * The three ways a promo write can fail in the database, as the errors the API answers with. Its
 * caller owns the transaction, so it is the caller that catches and asks for the translation.
 */
export function asPromoWriteError(error: unknown): unknown {
  if (isUniqueViolation(error)) {
    return new PromoCodeTakenError();
  }

  if (isForeignKeyViolation(error)) {
    return new PromoTicketNotInEventError();
  }

  return String(error).includes(WITHIN_LIMIT_CONSTRAINT) ? new PromoLimitTooLowError() : error;
}

/** What an audit entry records about a code: the only two fields a report can't do without. */
export const termsOf = ({
  discountType,
  value,
}: Pick<PromoCodeRecord, 'discountType' | 'value'>) => ({
  discountType,
  value: String(value),
});

@Injectable()
export class PromoCodesRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
  ) {}

  async list(eventId: string): Promise<PromoCodeRecord[]> {
    const rows = await this.prisma.client.promoCode.findMany({
      where: { eventId },
      orderBy: { id: 'asc' },
      include: WITH_TICKETS,
    });

    return rows.map(toRecord);
  }

  private matching(
    eventId: string,
    { q, state, batch }: ExportPromoCodesQuery,
    now: Date,
  ): Prisma.PromoCodeWhereInput {
    const { maxUses } = this.prisma.client.promoCode.fields;

    return {
      eventId,
      ...(q && { code: { contains: q.toUpperCase() } }),
      ...(batch && { batchName: batch }),
      ...(state && stateFilter(state, now, maxUses)),
    };
  }

  /** In the database, because a batch can run to thousands, and a page only shows 25. */
  async page(eventId: string, query: ListPromoCodesQuery, now: Date) {
    const where = this.matching(eventId, query, now);
    const [rows, total] = await Promise.all([
      this.prisma.client.promoCode.findMany({
        where,
        orderBy: { id: 'asc' },
        include: WITH_TICKETS,
        ...pageWindow(query),
      }),
      this.prisma.client.promoCode.count({ where }),
    ]);

    return { rows: rows.map(toRecord), total };
  }

  async listMatching(
    eventId: string,
    query: ExportPromoCodesQuery,
    now: Date,
  ): Promise<PromoCodeRecord[]> {
    const rows = await this.prisma.client.promoCode.findMany({
      where: this.matching(eventId, query, now),
      orderBy: { id: 'asc' },
      include: WITH_TICKETS,
      take: EXPORT_LIMIT,
    });

    return rows.map(toRecord);
  }

  count(eventId: string): Promise<number> {
    return this.prisma.client.promoCode.count({ where: { eventId } });
  }

  async batches(eventId: string) {
    const groups = await this.prisma.client.promoCode.groupBy({
      by: ['batchName'],
      where: { eventId, batchName: { not: null } },
      _count: { _all: true },
      _sum: { used: true },
      orderBy: { batchName: 'asc' },
    });

    return groups.flatMap(({ batchName, _count, _sum }) =>
      batchName === null ? [] : [{ name: batchName, codes: _count._all, used: _sum.used ?? 0 }],
    );
  }

  async find(eventId: string, id: string): Promise<PromoCodeRecord | null> {
    const row = await this.prisma.client.promoCode.findFirst({
      where: { id, eventId },
      include: WITH_TICKETS,
    });

    return row && toRecord(row);
  }

  async findByCode(eventId: string, code: string): Promise<PromoCodeRecord | null> {
    const row = await this.prisma.client.promoCode.findFirst({
      where: { eventId, code },
      include: WITH_TICKETS,
    });

    return row && toRecord(row);
  }

  private async linkTickets(
    transaction: TenantTransaction,
    eventId: string,
    promoCodeId: string,
    ticketTypeIds: readonly string[],
  ): Promise<void> {
    const { organizationId } = this.tenant;

    for (const ticketTypeId of ticketTypeIds) {
      await transaction.promoCodeTicket.create({
        data: { promoCodeId, ticketTypeId, eventId, organizationId },
      });
    }
  }

  /** The row as it is inside a write's own transaction, so an audit entry can quote it. */
  async findIn(
    transaction: TenantTransaction,
    eventId: string,
    id: string,
  ): Promise<PromoCodeRecord | null> {
    const row = await transaction.promoCode.findFirst({
      where: { id, eventId },
      include: WITH_TICKETS,
    });

    return row && toRecord(row);
  }

  async rowIn(transaction: TenantTransaction, id: string): Promise<PromoCodeRecord> {
    return toRecord(
      await transaction.promoCode.findUniqueOrThrow({ where: { id }, include: WITH_TICKETS }),
    );
  }

  async insert(
    transaction: TenantTransaction,
    eventId: string,
    input: PromoCodeInput,
  ): Promise<string> {
    const { id } = await transaction.promoCode.create({
      data: { ...columnsOf(input), eventId, organizationId: this.tenant.organizationId },
    });

    await this.linkTickets(transaction, eventId, id, input.ticketTypeIds);

    return id;
  }

  /**
   * All of them or none. A clash with an existing code just means trying again for that one, and
   * `skipDuplicates` is what makes a retry cheap: the codes already taken simply don't land.
   */
  async insertBatch(
    transaction: TenantTransaction,
    eventId: string,
    input: PromoBatchInput,
  ): Promise<number> {
    const { name, prefix, quantity, ticketTypeIds } = input;
    const { organizationId } = this.tenant;
    const ids: string[] = [];

    for (let attempt = 0; attempt < GENERATION_ATTEMPTS && ids.length < quantity; attempt += 1) {
      const rows = await transaction.promoCode.createManyAndReturn({
        data: generateCodes(prefix, quantity - ids.length).map((code) => ({
          ...termsColumns(input),
          code,
          batchName: name,
          eventId,
          organizationId,
        })),
        skipDuplicates: true,
        select: { id: true },
      });

      ids.push(...rows.map(({ id }) => id));
    }

    if (ids.length < quantity) {
      throw new PromoCodeTakenError();
    }

    if (ticketTypeIds.length > 0) {
      await transaction.promoCodeTicket.createManyAndReturn({
        data: ids.flatMap((promoCodeId) =>
          ticketTypeIds.map((ticketTypeId) => ({
            promoCodeId,
            ticketTypeId,
            eventId,
            organizationId,
          })),
        ),
      });
    }

    return ids.length;
  }

  /** Stops a leaked batch in one go, and each code's use count stays as it was. */
  async setBatchActive(
    transaction: TenantTransaction,
    eventId: string,
    name: string,
    isActive: boolean,
  ): Promise<number> {
    const { count } = await transaction.promoCode.updateMany({
      where: { eventId, batchName: name },
      data: { isActive, version: { increment: 1 } },
    });

    return count;
  }

  /**
   * `used: 0` goes in the same statement as the version check when the terms change, so a code
   * someone is spending right now keeps the terms it was spent on. Returns the rows it changed.
   */
  async updateTerms(
    transaction: TenantTransaction,
    eventId: string,
    { id, version, input, changesTerms }: UpdateTermsArgs,
  ): Promise<number> {
    const { count } = await transaction.promoCode.updateMany({
      where: { id, eventId, version, ...(changesTerms && { used: 0 }) },
      data: { ...columnsOf(input), version: { increment: 1 } },
    });

    if (count === 0) {
      return 0;
    }

    await transaction.promoCodeTicket.deleteMany({ where: { promoCodeId: id } });
    await this.linkTickets(transaction, eventId, id, input.ticketTypeIds);

    return count;
  }

  /** `used` in the same statement, so a checkout can't take a use as this runs. */
  async deleteUnused(transaction: TenantTransaction, eventId: string, id: string): Promise<number> {
    const { count } = await transaction.promoCode.deleteMany({ where: { id, eventId, used: 0 } });

    return count;
  }

  /** For duplicating an event. Uses start again, and dates have already moved. */
  async copyInto(
    transaction: TenantTransaction,
    eventId: string,
    codes: readonly PromoCodeInput[],
  ): Promise<void> {
    for (const code of codes) {
      await this.insert(transaction, eventId, code);
    }
  }
}
