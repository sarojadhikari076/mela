import { Injectable } from '@nestjs/common';
import type {
  OptionChoiceInput,
  OptionGroupInput,
  OptionGroupScope,
  OptionGroupType,
} from '@ticketpulse/contracts';
import { MAX_OPTION_GROUPS_PER_EVENT, SUPPORTED_CURRENCIES } from '@ticketpulse/contracts';
import { z } from 'zod';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '../../../core/tenancy/tenant-prisma.service.js';
import { PoolsService } from '../../inventory/index.js';
import {
  OptionChoiceNotInGroupError,
  OptionGroupEditConflictError,
  OptionGroupNotFoundError,
  TooManyOptionGroupsError,
} from '../domain/option-group-errors.js';

const WITH_LINKS = {
  choices: { orderBy: { position: 'asc' } },
  ticketTypes: { select: { ticketTypeId: true } },
} as const;
const currencySchema = z.enum(SUPPORTED_CURRENCIES);

type OptionChoiceRecord = {
  id: string;
  name: string;
  priceChangeMinor: number;
  currency: (typeof SUPPORTED_CURRENCIES)[number];
  poolId: string | null;
};

export type OptionGroupRecord = {
  id: string;
  eventId: string;
  name: string;
  description: string;
  type: OptionGroupType;
  scope: OptionGroupScope;
  isRequired: boolean;
  isSensitive: boolean;
  version: number;
  choices: OptionChoiceRecord[];
  ticketTypeIds: string[];
};

type OptionGroupRow = Omit<OptionGroupRecord, 'choices' | 'ticketTypeIds'> & {
  choices: (Omit<OptionChoiceRecord, 'currency'> & { currency: string })[];
  ticketTypes: { ticketTypeId: string }[];
};

function toRecord(row: OptionGroupRow): OptionGroupRecord {
  const { id, eventId, name, description, type, scope, isRequired, isSensitive, version } = row;

  return {
    id,
    eventId,
    name,
    description,
    type,
    scope,
    isRequired,
    isSensitive,
    version,
    choices: row.choices.map(
      ({ id: choiceId, name: choiceName, priceChangeMinor, poolId, currency }) => ({
        id: choiceId,
        name: choiceName,
        priceChangeMinor,
        poolId,
        currency: currencySchema.parse(currency),
      }),
    ),
    ticketTypeIds: row.ticketTypes.map(({ ticketTypeId }) => ticketTypeId),
  };
}

function columnsOf({ name, description, type, scope, isRequired, isSensitive }: OptionGroupInput) {
  return { name, description, type, scope, isRequired, isSensitive };
}

type WriteChoicesArgs = { id: string; eventId: string; name: string };

@Injectable()
export class OptionGroupsRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
    private readonly pools: PoolsService,
  ) {}

  /** Oldest first, which is the order buyers are asked in. */
  async list(eventId: string): Promise<OptionGroupRecord[]> {
    return this.listForEvents([eventId]);
  }

  async listForEvents(eventIds: string[]): Promise<OptionGroupRecord[]> {
    const rows = await this.prisma.client.optionGroup.findMany({
      where: { eventId: { in: eventIds } },
      orderBy: { id: 'asc' },
      include: WITH_LINKS,
    });

    return rows.map(toRecord);
  }

  countInEvent(eventId: string, ids: string[]): Promise<number> {
    return this.prisma.client.optionGroup.count({ where: { eventId, id: { in: ids } } });
  }

  /** Mirrors a ticket's own limit: the pool stays, unlinked, because holds still point at it. */
  private async writeStock(
    transaction: TenantTransaction,
    eventId: string,
    name: string,
    capacity: number | null,
    poolId: string | null,
  ): Promise<string | null> {
    if (capacity === null) {
      if (poolId !== null) {
        await this.pools.assertUnused(transaction, poolId);
      }

      return null;
    }

    if (poolId === null) {
      return this.pools.createDedicated(transaction, eventId, { name, capacity });
    }

    await this.pools.updateDedicated(transaction, poolId, { name, capacity });

    return poolId;
  }

  /** Choices the form left out are removed. Ids are checked, or stock could move between groups. */
  private async writeChoices(
    transaction: TenantTransaction,
    group: WriteChoicesArgs,
    choices: OptionChoiceInput[],
    existing: { id: string; poolId: string | null }[],
  ): Promise<void> {
    const { id: groupId, eventId } = group;
    const { organizationId } = this.tenant;
    const known = new Map(existing.map((choice) => [choice.id, choice]));
    const kept = new Set(choices.map(({ id }) => id));

    if (choices.some(({ id }) => id !== null && !known.has(id))) {
      throw new OptionChoiceNotInGroupError();
    }

    for (const { id, poolId } of existing.filter((choice) => !kept.has(choice.id))) {
      if (poolId !== null) {
        await this.pools.assertUnused(transaction, poolId);
      }

      await transaction.optionChoice.delete({ where: { id } });
    }

    for (const [position, choice] of choices.entries()) {
      const { id, name, priceChangeMinor, currency, capacity } = choice;
      const current = id === null ? undefined : known.get(id);
      const poolId = await this.writeStock(
        transaction,
        eventId,
        `${group.name}: ${name}`,
        capacity,
        current?.poolId ?? null,
      );
      const columns = { name, position, priceChangeMinor, currency, poolId };

      if (current) {
        await transaction.optionChoice.update({ where: { id: current.id }, data: columns });
      } else {
        await transaction.optionChoice.create({
          data: { ...columns, groupId, eventId, organizationId },
        });
      }
    }
  }

  create(eventId: string, input: OptionGroupInput): Promise<OptionGroupRecord> {
    const { organizationId } = this.tenant;

    return this.prisma.client.$transaction(async (transaction) => {
      if (
        (await transaction.optionGroup.count({ where: { eventId } })) >= MAX_OPTION_GROUPS_PER_EVENT
      ) {
        throw new TooManyOptionGroupsError();
      }

      const { id } = await transaction.optionGroup.create({
        data: { ...columnsOf(input), eventId, organizationId },
      });

      await this.writeChoices(transaction, { id, eventId, name: input.name }, input.choices, []);

      return toRecord(
        await transaction.optionGroup.findUniqueOrThrow({ where: { id }, include: WITH_LINKS }),
      );
    });
  }

  update(
    id: string,
    eventId: string,
    version: number,
    input: OptionGroupInput,
  ): Promise<OptionGroupRecord> {
    return this.prisma.client.$transaction(async (transaction) => {
      const { count } = await transaction.optionGroup.updateMany({
        where: { id, eventId, version },
        data: { ...columnsOf(input), version: { increment: 1 } },
      });

      if (count === 0) {
        const exists = await transaction.optionGroup.findFirst({
          where: { id, eventId },
          select: { id: true },
        });

        throw exists ? new OptionGroupEditConflictError() : new OptionGroupNotFoundError();
      }

      const existing = await transaction.optionChoice.findMany({
        where: { groupId: id },
        select: { id: true, poolId: true },
      });

      await this.writeChoices(
        transaction,
        { id, eventId, name: input.name },
        input.choices,
        existing,
      );

      return toRecord(
        await transaction.optionGroup.findUniqueOrThrow({ where: { id }, include: WITH_LINKS }),
      );
    });
  }

  /** Choices and links go with the group. Their pools stay, because holds still point at them. */
  remove(id: string, eventId: string): Promise<void> {
    return this.prisma.client.$transaction(async (transaction) => {
      const choices = await transaction.optionChoice.findMany({
        where: { groupId: id, eventId },
        select: { poolId: true },
      });

      for (const { poolId } of choices) {
        if (poolId !== null) {
          await this.pools.assertUnused(transaction, poolId);
        }
      }

      const { count } = await transaction.optionGroup.deleteMany({ where: { id, eventId } });

      if (count === 0) {
        throw new OptionGroupNotFoundError();
      }
    });
  }
}
