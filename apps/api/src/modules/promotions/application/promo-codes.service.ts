import { Injectable } from '@nestjs/common';
import {
  promoCodeInputSchema,
  type ListPromoCodesQuery,
  type PromoCodeInput,
  type PromoCodeList,
  type PromoCodeView,
} from '@ticketpulse/contracts';
import { z } from 'zod';

import { parseVersion } from '../../../core/http/if-match.js';
import { pageWindow, toPage } from '../../../core/http/pagination.js';
import type { TenantTransaction } from '../../../core/tenancy/tenant-prisma.service.js';
import { Clock } from '../../../core/time/clock.js';
import { EventsService } from '../../events/index.js';
import { PromoCodeNotFoundError } from '../domain/promo-errors.js';
import { copyableCodes, promoState } from '../domain/promo-rules.js';
import {
  PromoCodesRepository,
  type PromoCodeRecord,
} from '../infrastructure/promo-codes.repository.js';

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

  /** Filtered here, because a code's state depends on the clock. An event has few codes. */
  async list(eventId: string, query: ListPromoCodesQuery): Promise<PromoCodeList> {
    await this.events.find(eventId);

    const { q, state } = query;
    const needle = q?.toUpperCase() ?? '';
    const matching = (await this.codes.list(eventId))
      .map((record) => this.toView(record))
      .filter(({ code, state: current }) => {
        return code.includes(needle) && (state === undefined || current === state);
      });
    const { skip, take } = pageWindow(query);

    return toPage(matching.slice(skip, skip + take), matching.length, query);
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
    const copies = copyableCodes(records, new Set(tickets.keys())).map((record) => ({
      ...this.toView(record),
      startsAt: shifted(record.startsAt, shiftMs),
      endsAt: shifted(record.endsAt, shiftMs),
      ticketTypeIds: record.ticketTypeIds.flatMap((id) => tickets.get(id) ?? []),
    }));

    await this.codes.copyInto(transaction, eventId, copies);
  }
}
