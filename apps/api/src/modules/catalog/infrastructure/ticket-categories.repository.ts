import { Injectable } from '@nestjs/common';
import type { CategoryInput, CategoryView } from '@ticketpulse/contracts';
import { MAX_CATEGORIES_PER_EVENT } from '@ticketpulse/contracts';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { TenantPrismaService } from '../../../core/tenancy/tenant-prisma.service.js';
import {
  CategoryEditConflictError,
  CategoryNotEmptyError,
  CategoryNotFoundError,
  TooManyCategoriesError,
} from '../domain/ticket-type-errors.js';

const BOARD_ORDER = [{ position: 'asc' }, { id: 'asc' }] as const;

function toView({ id, name, description, version }: CategoryView): CategoryView {
  return { id, name, description, version };
}

@Injectable()
export class TicketCategoriesRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
  ) {}

  async list(eventId: string): Promise<CategoryView[]> {
    const rows = await this.prisma.client.ticketCategory.findMany({
      where: { eventId },
      orderBy: [...BOARD_ORDER],
    });

    return rows.map(toView);
  }

  async createMany(eventId: string, inputs: CategoryInput[]): Promise<CategoryView[]> {
    const { organizationId } = this.tenant;

    return this.prisma.client.$transaction(async (transaction) => {
      const existing = await transaction.ticketCategory.findMany({
        where: { eventId },
        select: { position: true },
      });

      if (existing.length + inputs.length > MAX_CATEGORIES_PER_EVENT) {
        throw new TooManyCategoriesError();
      }

      const first = Math.max(-1, ...existing.map(({ position }) => position)) + 1;
      const created: CategoryView[] = [];

      for (const [index, input] of inputs.entries()) {
        created.push(
          toView(
            await transaction.ticketCategory.create({
              data: { ...input, eventId, organizationId, position: first + index },
            }),
          ),
        );
      }

      return created;
    });
  }

  async update(
    id: string,
    eventId: string,
    version: number,
    input: CategoryInput,
  ): Promise<CategoryView> {
    const { count } = await this.prisma.client.ticketCategory.updateMany({
      where: { id, eventId, version },
      data: { ...input, version: { increment: 1 } },
    });

    if (count === 0) {
      const exists = await this.prisma.client.ticketCategory.findFirst({
        where: { id, eventId },
        select: { id: true },
      });

      throw exists ? new CategoryEditConflictError() : new CategoryNotFoundError();
    }

    return toView(await this.prisma.client.ticketCategory.findUniqueOrThrow({ where: { id } }));
  }

  remove(id: string, eventId: string): Promise<void> {
    return this.prisma.client.$transaction(async (transaction) => {
      if (await transaction.ticketType.findFirst({ where: { categoryId: id, eventId } })) {
        throw new CategoryNotEmptyError();
      }

      const { count } = await transaction.ticketCategory.deleteMany({ where: { id, eventId } });

      if (count === 0) {
        throw new CategoryNotFoundError();
      }
    });
  }

  /** Anything the caller didn't know about, such as a category just added, keeps its place last. */
  reorder(eventId: string, categoryIds: string[]): Promise<void> {
    return this.prisma.client.$transaction(async (transaction) => {
      const rows = await transaction.ticketCategory.findMany({
        where: { eventId },
        orderBy: [...BOARD_ORDER],
        select: { id: true, position: true },
      });
      const known = new Set(rows.map(({ id }) => id));

      if (categoryIds.some((id) => !known.has(id))) {
        throw new CategoryNotFoundError();
      }

      const listed = new Set(categoryIds);
      const order = [...categoryIds, ...rows.map(({ id }) => id).filter((id) => !listed.has(id))];
      const positions = new Map(rows.map(({ id, position }) => [id, position]));

      for (const [position, id] of order.entries()) {
        if (positions.get(id) !== position) {
          await transaction.ticketCategory.update({ where: { id }, data: { position } });
        }
      }
    });
  }
}
