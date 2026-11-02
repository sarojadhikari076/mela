import { Injectable } from '@nestjs/common';
import type { PromoCodeInput, PromoDiscountType } from '@ticketpulse/contracts';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '../../../core/tenancy/tenant-prisma.service.js';
import {
  PromoCodeEditConflictError,
  PromoCodeInUseError,
  PromoCodeLockedError,
  PromoCodeNotFoundError,
  PromoCodeTakenError,
  PromoLimitTooLowError,
  PromoTicketNotInEventError,
} from '../domain/promo-errors.js';

const WITH_TICKETS = { tickets: { select: { ticketTypeId: true } } } as const;
const UNIQUE_VIOLATION = 'P2002';
const FOREIGN_KEY_VIOLATION = 'P2003';
const WITHIN_LIMIT_CONSTRAINT = 'promo_code_uses_within_limit';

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
  version: number;
};

type PromoCodeRow = Omit<PromoCodeRecord, 'ticketTypeIds'> & {
  tickets: { ticketTypeId: string }[];
};

function toRecord({ tickets, ...row }: PromoCodeRow): PromoCodeRecord {
  const { id, code, discountType, value, currency, startsAt, endsAt } = row;
  const { maxUses, maxPerCustomer, isActive, used, version } = row;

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
    version,
    ticketTypeIds: tickets.map(({ ticketTypeId }) => ticketTypeId),
  };
}

const toDate = (value: string | null) => (value === null ? null : new Date(value));

function columnsOf(input: PromoCodeInput) {
  const { code, discountType, value, currency, maxUses, maxPerCustomer, isActive } = input;

  return {
    code,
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

function translate(error: unknown): unknown {
  const code = (error as { code?: string } | null)?.code;

  if (code === UNIQUE_VIOLATION) {
    return new PromoCodeTakenError();
  }

  if (code === FOREIGN_KEY_VIOLATION) {
    return new PromoTicketNotInEventError();
  }

  return String(error).includes(WITHIN_LIMIT_CONSTRAINT) ? new PromoLimitTooLowError() : error;
}

const termsOf = ({ discountType, value }: Pick<PromoCodeRecord, 'discountType' | 'value'>) => ({
  discountType,
  value: String(value),
});

@Injectable()
export class PromoCodesRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
  ) {}

  async list(eventId: string): Promise<PromoCodeRecord[]> {
    const rows = await this.prisma.client.promoCode.findMany({
      where: { eventId },
      orderBy: { id: 'asc' },
      include: WITH_TICKETS,
    });

    return rows.map(toRecord);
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

  private async insert(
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

  async create(eventId: string, input: PromoCodeInput): Promise<PromoCodeRecord> {
    try {
      return await this.prisma.client.$transaction(async (transaction) => {
        const id = await this.insert(transaction, eventId, input);

        await this.audit.record(transaction, {
          organizationId: this.tenant.organizationId,
          action: 'PROMO_CODE_CREATED',
          targetId: id,
          targetLabel: input.code,
          after: termsOf({ ...input }),
        });

        return toRecord(
          await transaction.promoCode.findUniqueOrThrow({
            where: { id },
            include: WITH_TICKETS,
          }),
        );
      });
    } catch (error) {
      throw translate(error);
    }
  }

  /** Used codes keep their terms, so reports can always say what a code really gave away. */
  async update(
    eventId: string,
    id: string,
    version: number,
    input: PromoCodeInput,
  ): Promise<PromoCodeRecord> {
    try {
      return await this.prisma.client.$transaction(async (transaction) => {
        const current = await transaction.promoCode.findFirst({ where: { id, eventId } });

        if (!current) {
          throw new PromoCodeNotFoundError();
        }

        const { code, discountType, value } = columnsOf(input);
        const changesTerms =
          code !== current.code || discountType !== current.discountType || value !== current.value;
        const { count } = await transaction.promoCode.updateMany({
          where: { id, eventId, version, ...(changesTerms && { used: 0 }) },
          data: { ...columnsOf(input), version: { increment: 1 } },
        });

        if (count === 0) {
          throw current.version === version && changesTerms
            ? new PromoCodeLockedError()
            : new PromoCodeEditConflictError();
        }

        await transaction.promoCodeTicket.deleteMany({ where: { promoCodeId: id } });
        await this.linkTickets(transaction, eventId, id, input.ticketTypeIds);
        await this.audit.record(transaction, {
          organizationId: this.tenant.organizationId,
          action: 'PROMO_CODE_CHANGED',
          targetId: id,
          targetLabel: code,
          before: termsOf(current),
          after: termsOf({ discountType, value }),
        });

        return toRecord(
          await transaction.promoCode.findUniqueOrThrow({
            where: { id },
            include: WITH_TICKETS,
          }),
        );
      });
    } catch (error) {
      throw translate(error);
    }
  }

  remove(eventId: string, id: string): Promise<void> {
    return this.prisma.client.$transaction(async (transaction) => {
      const current = await transaction.promoCode.findFirst({ where: { id, eventId } });

      if (!current) {
        throw new PromoCodeNotFoundError();
      }

      // `used` in the same statement, so a checkout can't take a use as this runs.
      const { count } = await transaction.promoCode.deleteMany({
        where: { id, eventId, used: 0 },
      });

      if (count === 0) {
        throw new PromoCodeInUseError();
      }

      await this.audit.record(transaction, {
        organizationId: this.tenant.organizationId,
        action: 'PROMO_CODE_DELETED',
        targetId: id,
        targetLabel: current.code,
        before: termsOf(current),
      });
    });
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
