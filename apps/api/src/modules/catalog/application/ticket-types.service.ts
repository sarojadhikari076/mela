import type {
  EntryWindow,
  EventView,
  TicketBoardOrder,
  TicketMove,
  TicketSalesState,
  TicketStatus,
  TicketStock,
  TicketTypeInput,
  TicketTypeList,
  TicketTypeView,
} from '@mela/contracts';
import { quoteTicket, type FeeSchedule } from '@mela/pricing';
import { Injectable } from '@nestjs/common';

import { assertEventCurrency } from '#core/errors/currency-mismatch-error.js';
import { parseVersion } from '#core/http/if-match.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { PoolsService, type PoolStock } from '../../inventory/index.js';
import { MediaService } from '../../media/index.js';
import { OptionGroupNotInEventError } from '../domain/option-group-errors.js';
import { cheapestRequiredChange, requiredOptionLimit } from '../domain/option-stock.js';
import { createsReleaseCycle, resolveSalesStates } from '../domain/sales-state.js';
import { currentPools, drawsOnOtherPools } from '../domain/ticket-pools.js';
import {
  CategoryNotInEventError,
  InvalidAddOnParentError,
  InvalidReleaseError,
  TicketPoolsLockedError,
  TicketTypeNotFoundError,
} from '../domain/ticket-type-errors.js';
import {
  OptionGroupsRepository,
  type OptionGroupRecord,
} from '../infrastructure/option-groups.repository.js';
import type { TicketTypeRecord } from '../infrastructure/ticket-type-rows.js';
import { TicketTypesRepository } from '../infrastructure/ticket-types.repository.js';

import { CatalogSnapshots, feeScheduleIn, type CatalogSnapshot } from './catalog-snapshots.js';
import { requireUuid } from './require-uuid.js';

const NO_STOCK: TicketStock = { capacity: 0, sold: 0, held: 0, allocated: 0, available: 0 };

/**
 * A ticket that draws on several pools can only sell as many as the tightest one allows, and no
 * more than its required options can still be answered.
 */
export function stockOf(
  { poolIds, optionGroupIds }: Pick<TicketTypeRecord, 'poolIds' | 'optionGroupIds'>,
  stock: ReadonlyMap<string, PoolStock>,
  optionGroups: readonly OptionGroupRecord[],
) {
  const pools = poolIds.flatMap((id) => stock.get(id) ?? []);
  const tightest = pools.reduce<PoolStock | undefined>(
    (lowest, pool) => (!lowest || pool.available < lowest.available ? pool : lowest),
    undefined,
  );
  const { capacity, sold, held, allocated, available } = tightest ?? NO_STOCK;
  const optionLimit = requiredOptionLimit(
    optionGroups.filter(({ id }) => optionGroupIds.includes(id)),
    (poolId) => stock.get(poolId)?.available ?? 0,
  );
  const limited = optionLimit === null ? available : Math.min(available, optionLimit);

  return { capacity, sold, held, allocated, available: limited };
}

const toIso = (value: Date | null) => value?.toISOString() ?? null;

type ToViewArgs = {
  record: TicketTypeRecord;
  event: EventView;
  stock: ReadonlyMap<string, PoolStock>;
  optionGroups: readonly OptionGroupRecord[];
  salesState: TicketSalesState;
  imageUrl: string | null;
  feeSchedule: FeeSchedule;
};

/** The server calculates every price. See rule 2 in docs/00-start-here.md. */
function toView({
  record,
  event: { feeMode },
  stock,
  optionGroups,
  salesState,
  imageUrl,
  feeSchedule,
}: ToViewArgs): TicketTypeView {
  const { id, categoryId, name, description, itemType, saleMode, status, visibility } = record;
  const { kind, priceMinor, currency, poolIds, parentIds, releaseAfterId } = record;
  const { minPerOrder, maxPerOrder, maxPerParent, minimumAge, optionGroupIds, imageId } = record;
  const { version } = record;
  const quote = quoteTicket(priceMinor, feeMode, feeSchedule);
  const ownPool = poolIds.map((poolId) => stock.get(poolId)).find((pool) => pool?.isDedicated);

  return {
    id,
    categoryId,
    name,
    description,
    itemType,
    saleMode,
    status,
    visibility,
    salesState,
    kind,
    parentIds,
    releaseAfterId,
    minPerOrder,
    maxPerOrder,
    maxPerParent,
    minimumAge,
    optionGroupIds,
    imageId,
    imageUrl,
    version,
    ownCapacity: ownPool?.capacity ?? null,
    poolIds: poolIds.filter((poolId) => !stock.get(poolId)?.isDedicated),
    stock: stockOf(record, stock, optionGroups),
    salesStartsAt: toIso(record.salesStartsAt),
    salesEndsAt: toIso(record.salesEndsAt),
    validFrom: toIso(record.validFrom),
    validUntil: toIso(record.validUntil),
    price: { amountMinor: priceMinor, currency },
    buyerPays: { amountMinor: quote.buyerPaysMinor, currency },
    organiserReceives: { amountMinor: quote.organiserReceivesMinor, currency },
  };
}

@Injectable()
export class TicketTypesService {
  constructor(
    private readonly ticketTypes: TicketTypesRepository,
    private readonly optionGroups: OptionGroupsRepository,
    private readonly snapshots: CatalogSnapshots,
    private readonly events: EventsService,
    private readonly pools: PoolsService,
    private readonly media: MediaService,
    private readonly clock: Clock,
  ) {}

  private async views(event: EventView): Promise<TicketTypeView[]> {
    return this.viewsOf(event, await this.snapshots.of(event.id));
  }

  /** Sales states depend on other tickets, so one ticket's view still needs the whole event. */
  viewsOf(event: EventView, catalog: CatalogSnapshot): TicketTypeView[] {
    const { records, stock, optionGroups } = catalog;
    const feeSchedule = feeScheduleIn(catalog, event.currency);
    const states = resolveSalesStates(
      records.map((record) => ({
        ...record,
        available: stockOf(record, stock, optionGroups).available,
      })),
      { status: event.status, endsAt: new Date(event.endsAt) },
      this.clock.now(),
    );

    return records.map((record) =>
      toView({
        record,
        event,
        stock,
        optionGroups,
        salesState: states.get(record.id) ?? 'DRAFT',
        imageUrl: this.media.publicUrl(record.imageId),
        feeSchedule,
      }),
    );
  }

  /**
   * When each of an event's tickets admits someone. The door asks for this rather than reading
   * `ticket_type` itself, which is another module's table (doc 11's boundary rule).
   */
  entryWindows(eventId: string): Promise<EntryWindow[]> {
    return this.ticketTypes.entryWindows(eventId);
  }

  private async view(event: EventView, id: string): Promise<TicketTypeView> {
    const view = (await this.views(event)).find((ticket) => ticket.id === id);

    if (!view) {
      throw new TicketTypeNotFoundError();
    }

    return view;
  }

  private async assertLinksValid(
    eventId: string,
    input: TicketTypeInput,
    ticketTypeId: string | null,
  ): Promise<void> {
    await this.pools.assertInEvent(eventId, input.poolIds);

    const { optionGroupIds } = input;

    if ((await this.optionGroups.countInEvent(eventId, optionGroupIds)) !== optionGroupIds.length) {
      throw new OptionGroupNotInEventError();
    }

    if (input.imageId !== null) {
      await this.media.assertUsable(eventId, input.imageId, 'TICKET_IMAGE');
    }

    const records = await this.ticketTypes.list(eventId);
    const byId = new Map(records.map((record) => [record.id, record]));

    if (input.releaseAfterId !== null) {
      const chain = new Map(records.map(({ id, releaseAfterId }) => [id, releaseAfterId]));

      if (
        !byId.has(input.releaseAfterId) ||
        (ticketTypeId !== null && createsReleaseCycle(ticketTypeId, input.releaseAfterId, chain))
      ) {
        throw new InvalidReleaseError();
      }
    }

    // Parents are always sold on their own, so a basket can never need an add-on's add-on.
    const parentsValid = input.parentIds.every(
      (id) => id !== ticketTypeId && byId.get(id)?.saleMode === 'STANDALONE',
    );
    const isAddOnWithAddOns =
      input.saleMode === 'ADD_ON' &&
      records.some(({ parentIds }) => ticketTypeId !== null && parentIds.includes(ticketTypeId));

    if (!parentsValid || isAddOnWithAddOns) {
      throw new InvalidAddOnParentError();
    }
  }

  async list(eventId: string): Promise<TicketTypeList> {
    return { items: await this.views(await this.events.find(eventId)) };
  }

  /** What a buyer pays first: each ticket's all-in price with its cheapest required options. */
  allInPrices(event: EventView, catalog: CatalogSnapshot): Map<string, number> {
    const { records, stock, optionGroups } = catalog;
    const schedule = feeScheduleIn(catalog, event.currency);
    const available = (poolId: string) => stock.get(poolId)?.available ?? 0;

    return new Map(
      records.map(({ id, priceMinor, optionGroupIds }) => {
        const required = optionGroups.filter((group) => optionGroupIds.includes(group.id));
        const unitPrice = priceMinor + cheapestRequiredChange(required, available);

        return [id, quoteTicket(unitPrice, event.feeMode, schedule).buyerPaysMinor];
      }),
    );
  }

  async create(eventId: string, input: TicketTypeInput): Promise<TicketTypeView> {
    const event = await this.events.find(eventId);

    assertEventCurrency(event, [input.currency]);
    await this.assertLinksValid(eventId, input, null);

    const { id } = await this.ticketTypes.create(eventId, input);

    return this.view(event, id);
  }

  async update(
    eventId: string,
    ticketTypeId: string,
    ifMatch: string | undefined,
    input: TicketTypeInput,
  ): Promise<TicketTypeView> {
    const event = await this.events.find(eventId);

    assertEventCurrency(event, [input.currency]);
    requireUuid(ticketTypeId, () => new TicketTypeNotFoundError());

    const version = parseVersion(ifMatch);
    const existing = await this.ticketTypes.find(ticketTypeId, eventId);

    if (!existing) {
      throw new TicketTypeNotFoundError();
    }

    // The board moves cards between categories, so an edit form can't drag one back.
    if (input.categoryId !== existing.categoryId) {
      throw new CategoryNotInEventError();
    }

    await this.assertLinksValid(eventId, input, ticketTypeId);

    const pools = currentPools(existing.poolIds, await this.pools.stock(eventId));

    if (drawsOnOtherPools(pools, input) && (await this.ticketTypes.isCounted(ticketTypeId))) {
      throw new TicketPoolsLockedError();
    }

    await this.ticketTypes.update(ticketTypeId, eventId, version, input, pools.ownPoolId);

    return this.view(event, ticketTypeId);
  }

  async setStatus(
    eventId: string,
    ticketTypeId: string,
    status: TicketStatus,
  ): Promise<TicketTypeView> {
    const event = await this.events.find(eventId);

    requireUuid(ticketTypeId, () => new TicketTypeNotFoundError());
    await this.ticketTypes.setStatus(ticketTypeId, eventId, status);

    return this.view(event, ticketTypeId);
  }

  /** A copy starts as a draft, so it can't go on sale before the organiser has changed it. */
  async duplicate(eventId: string, ticketTypeId: string): Promise<TicketTypeView> {
    const event = await this.events.find(eventId);

    requireUuid(ticketTypeId, () => new TicketTypeNotFoundError());

    const view = await this.view(event, ticketTypeId);
    const { id } = await this.ticketTypes.create(
      eventId,
      {
        categoryId: view.categoryId,
        name: `${view.name} (copy)`,
        description: view.description,
        itemType: view.itemType,
        saleMode: view.saleMode,
        visibility: view.visibility,
        kind: view.kind,
        priceMinor: view.price.amountMinor,
        currency: view.price.currency,
        ownCapacity: view.ownCapacity,
        poolIds: view.poolIds,
        salesStartsAt: view.salesStartsAt,
        salesEndsAt: view.salesEndsAt,
        validFrom: view.validFrom,
        validUntil: view.validUntil,
        releaseAfterId: null,
        minPerOrder: view.minPerOrder,
        maxPerOrder: view.maxPerOrder,
        maxPerParent: view.maxPerParent,
        minimumAge: view.minimumAge,
        parentIds: view.parentIds,
        optionGroupIds: view.optionGroupIds,
        imageId: view.imageId,
      },
      'DRAFT',
    );

    return this.view(event, id);
  }

  async move(
    eventId: string,
    ticketTypeId: string,
    { categoryId, beforeTicketTypeId }: TicketMove,
  ): Promise<TicketBoardOrder> {
    await this.events.find(eventId);

    requireUuid(ticketTypeId, () => new TicketTypeNotFoundError());
    await this.ticketTypes.move(ticketTypeId, eventId, categoryId, beforeTicketTypeId);

    return this.ticketTypes.boardOrder(eventId);
  }
}
