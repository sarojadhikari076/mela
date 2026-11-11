import type { SeedEvent, SeedOption } from './event-data.js';
import type { Transaction } from './shared.js';

type SeedCatalogArgs = { eventId: string; organizationId: string };

/** The event's own currency, which every price on it must carry (decision 430). */
async function currencyOf(transaction: Transaction, eventId: string): Promise<string> {
  const { currency } = await transaction.event.findUniqueOrThrow({
    where: { id: eventId },
    select: { currency: true },
  });

  return currency;
}

/**
 * Lays out a seeded event's board. It only runs once per event, when the event's first category
 * is missing, so anything changed by hand in the dashboard survives the next `pnpm dev`.
 */
export async function seedCatalog(
  transaction: Transaction,
  scope: SeedCatalogArgs,
  seed: SeedEvent,
) {
  const { eventId } = scope;
  const currency = await currencyOf(transaction, eventId);
  const legacyTickets = await transaction.ticketType.findMany({ where: { eventId } });
  const legacyCategories = await transaction.ticketCategory.findMany({ where: { eventId } });
  const poolIds = new Map<string, string>();
  const categoryIds = new Map<string, string>();
  const ticketIds = new Map<string, string>();

  for (const pool of seed.pools) {
    const existing = await transaction.inventoryPool.findFirst({
      where: { eventId, name: pool.name, isDedicated: false },
    });
    const { id } = existing
      ? await transaction.inventoryPool.update({ where: { id: existing.id }, data: pool })
      : await transaction.inventoryPool.create({ data: { ...pool, ...scope } });

    poolIds.set(pool.name, id);
  }

  for (const [position, name] of seed.categories.entries()) {
    const { id } = await transaction.ticketCategory.create({
      data: { name, description: '', position, ...scope },
    });

    categoryIds.set(name, id);
  }

  for (const [position, ticket] of seed.tickets.entries()) {
    const { category, pools = [], ownCapacity, ownSold, releaseAfter, parents = [] } = ticket;
    const { salesStartsAt, salesEndsAt, validFrom, validUntil, name } = ticket;
    const data = {
      name,
      description: ticket.description ?? '',
      kind: ticket.kind,
      priceMinor: ticket.priceMinor,
      itemType: ticket.itemType ?? 'ADMISSION',
      saleMode: ticket.saleMode ?? 'STANDALONE',
      status: ticket.status ?? 'ACTIVE',
      visibility: ticket.visibility ?? 'PUBLIC',
      maxPerOrder: ticket.maxPerOrder ?? 10,
      maxPerParent: ticket.maxPerParent ?? null,
      minimumAge: ticket.minimumAge ?? null,
      categoryId: categoryIds.get(category) ?? '',
      position,
      salesStartsAt: salesStartsAt ? new Date(salesStartsAt) : null,
      salesEndsAt: salesEndsAt ? new Date(salesEndsAt) : null,
      validFrom: validFrom ? new Date(validFrom) : null,
      validUntil: validUntil ? new Date(validUntil) : null,
      releaseAfterId: releaseAfter ? (ticketIds.get(releaseAfter) ?? null) : null,
    };
    const existing = legacyTickets.find((legacy) => legacy.name === name);
    const { id } = existing
      ? await transaction.ticketType.update({ where: { id: existing.id }, data })
      : await transaction.ticketType.create({ data: { ...data, currency, ...scope } });

    ticketIds.set(name, id);
    await transaction.ticketTypePool.deleteMany({ where: { ticketTypeId: id } });

    const links = pools.map((pool) => poolIds.get(pool) ?? '');

    if (ownCapacity !== undefined) {
      const pool = await transaction.inventoryPool.create({
        data: {
          name,
          capacity: ownCapacity,
          sold: ownSold ?? 0,
          isDedicated: true,
          ...scope,
        },
      });

      links.push(pool.id);
    }

    for (const poolId of links) {
      await transaction.ticketTypePool.create({ data: { ticketTypeId: id, poolId, ...scope } });
    }

    for (const parent of parents) {
      await transaction.ticketAddOn.create({
        data: { addOnId: id, parentId: ticketIds.get(parent) ?? '', ...scope },
      });
    }
  }

  await transaction.ticketCategory.deleteMany({
    where: { id: { in: legacyCategories.map(({ id }) => id) }, ticketTypes: { none: {} } },
  });
}

type SeedOptionsArgs = { eventId: string; organizationId: string };

/** Runs apart from the board, because events seeded before options existed have one already. */
export async function seedOptions(
  transaction: Transaction,
  scope: SeedOptionsArgs,
  options: SeedOption[],
) {
  const { eventId } = scope;

  if (options.length === 0 || (await transaction.optionGroup.findFirst({ where: { eventId } }))) {
    return;
  }

  const currency = await currencyOf(transaction, eventId);

  const tickets = await transaction.ticketType.findMany({ where: { eventId } });

  for (const option of options) {
    const { name, description = '', type, choices = [] } = option;
    const { id: groupId } = await transaction.optionGroup.create({
      data: {
        name,
        description,
        type,
        scope: option.scope ?? 'PER_ITEM',
        isRequired: option.isRequired ?? false,
        isSensitive: option.isSensitive ?? false,
        ...scope,
      },
    });

    for (const [position, choice] of choices.entries()) {
      const { capacity, sold = 0 } = choice;
      const pool =
        capacity === undefined
          ? null
          : await transaction.inventoryPool.create({
              data: {
                name: `${name}: ${choice.name}`,
                capacity,
                sold,
                isDedicated: true,
                ...scope,
              },
            });

      await transaction.optionChoice.create({
        data: {
          groupId,
          name: choice.name,
          position,
          priceChangeMinor: choice.priceChangeMinor ?? 0,
          currency,
          poolId: pool?.id ?? null,
          ...scope,
        },
      });
    }

    for (const { id: ticketTypeId } of tickets.filter((ticket) =>
      option.tickets.includes(ticket.name),
    )) {
      await transaction.ticketTypeOptionGroup.create({ data: { ticketTypeId, groupId, ...scope } });
    }
  }
}

type SeedAddedTicketsArgs = { eventId: string; organizationId: string };

export async function seedAddedTickets(
  transaction: Transaction,
  scope: SeedAddedTicketsArgs,
  seed: SeedEvent,
) {
  for (const {
    name,
    description,
    kind,
    priceMinor,
    category,
    ownCapacity = 0,
  } of seed.tickets.filter(({ addedLater }) => addedLater)) {
    const existing = await transaction.ticketType.findFirst({
      where: { eventId: scope.eventId, name },
    });
    const categoryRow = await transaction.ticketCategory.findFirst({
      where: { eventId: scope.eventId, name: category },
    });

    if (existing || !categoryRow) {
      continue;
    }

    const position = await transaction.ticketType.count({ where: { eventId: scope.eventId } });
    const currency = await currencyOf(transaction, scope.eventId);
    const { id: ticketTypeId } = await transaction.ticketType.create({
      data: {
        name,
        description: description ?? '',
        kind,
        priceMinor,
        currency,
        categoryId: categoryRow.id,
        position,
        ...scope,
      },
    });
    const { id: poolId } = await transaction.inventoryPool.create({
      data: { name, capacity: ownCapacity, sold: 0, isDedicated: true, ...scope },
    });

    await transaction.ticketTypePool.create({ data: { ticketTypeId, poolId, ...scope } });
  }
}
