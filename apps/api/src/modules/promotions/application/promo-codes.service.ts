import { Injectable } from '@nestjs/common';
import {
  promoCodeInputSchema,
  type ExportPromoCodesQuery,
  type ListPromoCodesQuery,
  type PromoBatchInput,
  type PromoBatchList,
  type PromoBatchResult,
  type PromoCodeInput,
  type PromoCodeList,
  type PromoCodeView,
} from '@ticketpulse/contracts';
import { z } from 'zod';

import { toCsv } from '../../../core/http/csv.js';
import { parseVersion } from '../../../core/http/if-match.js';
import { toPage } from '../../../core/http/pagination.js';
import type { TenantTransaction } from '../../../core/tenancy/tenant-prisma.service.js';
import { Clock } from '../../../core/time/clock.js';
import { EventsService } from '../../events/index.js';
import { PromoBatchTooLargeError, PromoCodeNotFoundError } from '../domain/promo-errors.js';
import { copyableCodes, promoState } from '../domain/promo-rules.js';
import {
  PromoCodesRepository,
  type PromoCodeRecord,
} from '../infrastructure/promo-codes.repository.js';

const MAX_CODES_PER_EVENT = 20_000;
const BASIS_POINTS_PER_PERCENT = 100;
const MINOR_UNITS = 100;

const shifted = (date: Date | null, byMs: number) =>
  date && new Date(date.getTime() + byMs).toISOString();

@Injectable()
export class PromoCodesService {
  constructor(
    private readonly codes: PromoCodesRepository,
    private readonly events: EventsService,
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
            : `${record.currency} ${(record.value / MINOR_UNITS).toFixed(2)}`,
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
    await this.events.find(eventId);

    if ((await this.codes.count(eventId)) + input.quantity > MAX_CODES_PER_EVENT) {
      throw new PromoBatchTooLargeError();
    }

    return { name: input.name, created: await this.codes.createBatch(eventId, input) };
  }

  async setBatchActive(eventId: string, name: string, isActive: boolean): Promise<void> {
    await this.events.find(eventId);
    await this.codes.setBatchActive(eventId, name, isActive);
  }

  async create(eventId: string, input: PromoCodeInput): Promise<PromoCodeView> {
    await this.events.find(eventId);

    return this.toView(await this.codes.create(eventId, input));
  }

  async update(
    eventId: string,
    id: string,
    ifMatch: string | undefined,
    input: PromoCodeInput,
  ): Promise<PromoCodeView> {
    await this.events.find(eventId);

    if (!z.uuid().safeParse(id).success) {
      throw new PromoCodeNotFoundError();
    }

    return this.toView(await this.codes.update(eventId, id, parseVersion(ifMatch), input));
  }

  async remove(eventId: string, id: string): Promise<void> {
    await this.events.find(eventId);

    if (!z.uuid().safeParse(id).success) {
      throw new PromoCodeNotFoundError();
    }

    await this.codes.remove(eventId, id);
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
