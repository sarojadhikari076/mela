import {
  type ExportPromoCodesQuery,
  isUuid,
  type ListPromoCodesQuery,
  minorToDecimal,
  type PromoBatchInput,
  type PromoBatchList,
  type PromoBatchResult,
  type PromoCodeInput,
  promoCodeInputSchema,
  type PromoCodeList,
  type PromoCodeView,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { assertEventCurrency } from '#core/errors/currency-mismatch-error.js';
import { toCsv } from '#core/http/csv.js';
import { parseVersion } from '#core/http/if-match.js';
import { toPage } from '#core/http/pagination.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import {
  PromoBatchNotFoundError,
  PromoBatchTooLargeError,
  PromoCodeEditConflictError,
  PromoCodeInUseError,
  PromoCodeLockedError,
  PromoCodeNotFoundError,
} from '../domain/promo-errors.js';
import { changesTerms, copyableCodes, promoState } from '../domain/promo-rules.js';
import {
  asPromoWriteError,
  type PromoCodeRecord,
  termsOf,
} from '../infrastructure/promo-code-rows.js';
import { PromoCodesRepository } from '../infrastructure/promo-codes.repository.js';

const BATCH_TRANSACTION = { maxWait: 10_000, timeout: 30_000 };

const MAX_CODES_PER_EVENT = 20_000;
const BASIS_POINTS_PER_PERCENT = 100;

const shifted = (date: Date | null, byMs: number) =>
  date && new Date(date.getTime() + byMs).toISOString();

@Injectable()
export class PromoCodesService {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly codes: PromoCodesRepository,
    private readonly events: EventsService,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  private toView(record: PromoCodeRecord): PromoCodeView {
    return {
      ...record,
      currency: promoCodeInputSchema.shape.currency.parse(record.currency),
      startsAt: record.startsAt?.toISOString() ?? null,
      endsAt: record.endsAt?.toISOString() ?? null,
      state: promoState(record, this.clock.now()),
    };
  }

  async list(eventId: string, query: ListPromoCodesQuery): Promise<PromoCodeList> {
    await this.events.find(eventId);

    const { rows, total } = await this.codes.page(eventId, query, this.clock.now());

    return toPage(
      rows.map((record) => this.toView(record)),
      total,
      query,
    );
  }

  /** Everything matching the filters, as a file to print or mail merge. */
  async exportCsv(eventId: string, query: ExportPromoCodesQuery): Promise<string> {
    await this.events.find(eventId);

    const records = await this.codes.listMatching(eventId, query, this.clock.now());

    return toCsv([
      ['Code', 'Discount', 'Used', 'Total uses', 'Status', 'Batch'],
      ...records.map((record) => {
        const { code, used, maxUses, batchName } = this.toView(record);

        return [
          code,
          record.discountType === 'PERCENT'
            ? `${String(record.value / BASIS_POINTS_PER_PERCENT)}%`
            : `${record.currency} ${minorToDecimal(record.value)}`,
          used,
          maxUses ?? 'No limit',
          this.toView(record).state,
          batchName ?? '',
        ];
      }),
    ]);
  }

  async batches(eventId: string): Promise<PromoBatchList> {
    await this.events.find(eventId);

    return { items: await this.codes.batches(eventId) };
  }

  async generate(eventId: string, input: PromoBatchInput): Promise<PromoBatchResult> {
    assertEventCurrency(await this.events.find(eventId), [input.currency]);

    if ((await this.codes.count(eventId)) + input.quantity > MAX_CODES_PER_EVENT) {
      throw new PromoBatchTooLargeError();
    }

    const created = await this.write(async () =>
      this.prisma.client.$transaction(async (transaction) => {
        const count = await this.codes.insertBatch(transaction, eventId, input);

        await this.audit.record(transaction, {
          organizationId: this.tenant.organizationId,
          action: 'PROMO_BATCH_GENERATED',
          targetId: eventId,
          targetLabel: input.name,
          after: { ...termsOf(input), quantity: String(input.quantity) },
        });

        return count;
      }, BATCH_TRANSACTION),
    );

    return { name: input.name, created };
  }

  async setBatchActive(eventId: string, name: string, isActive: boolean): Promise<void> {
    await this.events.find(eventId);
    await this.prisma.client.$transaction(async (transaction) => {
      const count = await this.codes.setBatchActive(transaction, eventId, name, isActive);

      if (count === 0) {
        throw new PromoBatchNotFoundError();
      }

      await this.audit.record(transaction, {
        organizationId: this.tenant.organizationId,
        action: isActive ? 'PROMO_BATCH_RESUMED' : 'PROMO_BATCH_PAUSED',
        targetId: eventId,
        targetLabel: name,
      });
    });
  }

  async create(eventId: string, input: PromoCodeInput): Promise<PromoCodeView> {
    assertEventCurrency(await this.events.find(eventId), [input.currency]);

    const record = await this.write(async () =>
      this.prisma.client.$transaction(async (transaction) => {
        const id = await this.codes.insert(transaction, eventId, input);

        await this.audit.record(transaction, {
          organizationId: this.tenant.organizationId,
          action: 'PROMO_CODE_CREATED',
          targetId: id,
          targetLabel: input.code,
          after: termsOf(input),
        });

        return this.codes.rowIn(transaction, id);
      }),
    );

    return this.toView(record);
  }

  /** Used codes keep their terms, so reports can always say what a code really gave away. */
  async update(
    eventId: string,
    id: string,
    ifMatch: string | undefined,
    input: PromoCodeInput,
  ): Promise<PromoCodeView> {
    assertEventCurrency(await this.events.find(eventId), [input.currency]);

    if (!isUuid(id)) {
      throw new PromoCodeNotFoundError();
    }

    const version = parseVersion(ifMatch);
    const record = await this.write(async () =>
      this.prisma.client.$transaction(async (transaction) => {
        const before = await this.codes.findIn(transaction, eventId, id);

        if (!before) {
          throw new PromoCodeNotFoundError();
        }

        const locksTerms = changesTerms(before, input);
        const count = await this.codes.updateTerms(transaction, eventId, {
          id,
          version,
          input,
          changesTerms: locksTerms,
        });

        if (count === 0) {
          throw before.version === version && locksTerms
            ? new PromoCodeLockedError()
            : new PromoCodeEditConflictError();
        }

        await this.audit.record(transaction, {
          organizationId: this.tenant.organizationId,
          action: 'PROMO_CODE_CHANGED',
          targetId: id,
          targetLabel: input.code,
          before: termsOf(before),
          after: termsOf(input),
        });

        return this.codes.rowIn(transaction, id);
      }),
    );

    return this.toView(record);
  }

  async remove(eventId: string, id: string): Promise<void> {
    await this.events.find(eventId);

    if (!isUuid(id)) {
      throw new PromoCodeNotFoundError();
    }

    await this.prisma.client.$transaction(async (transaction) => {
      const before = await this.codes.findIn(transaction, eventId, id);

      if (!before) {
        throw new PromoCodeNotFoundError();
      }

      if ((await this.codes.deleteUnused(transaction, eventId, id)) === 0) {
        throw new PromoCodeInUseError();
      }

      await this.audit.record(transaction, {
        organizationId: this.tenant.organizationId,
        action: 'PROMO_CODE_DELETED',
        targetId: id,
        targetLabel: before.code,
        before: termsOf(before),
      });
    });
  }

  /** A taken code, a ticket from another event and a limit below the uses already taken. */
  private async write<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      throw asPromoWriteError(error);
    }
  }

  listRecords(eventId: string): Promise<PromoCodeRecord[]> {
    return this.codes.list(eventId);
  }

  /** Part of duplicating an event, in its transaction. Tickets have already been copied. */
  async copyInto(
    transaction: TenantTransaction,
    eventId: string,
    records: readonly PromoCodeRecord[],
    tickets: ReadonlyMap<string, string>,
    shiftMs: number,
  ): Promise<void> {
    // A batch is handed out for one event, so its codes stay behind.
    const handMade = records.filter(({ batchName }) => batchName === null);
    const copies = copyableCodes(handMade, new Set(tickets.keys())).map((record) => ({
      ...this.toView(record),
      startsAt: shifted(record.startsAt, shiftMs),
      endsAt: shifted(record.endsAt, shiftMs),
      ticketTypeIds: record.ticketTypeIds.flatMap((id) => tickets.get(id) ?? []),
    }));

    await this.codes.copyInto(transaction, eventId, copies);
  }
}
