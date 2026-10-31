import { Injectable } from '@nestjs/common';
import { CATEGORY_STARTERS } from '@ticketpulse/contracts';
import type {
  CategoryInput,
  CategoryList,
  CategoryStarter,
  CategoryView,
} from '@ticketpulse/contracts';
import { z } from 'zod';

import { parseVersion } from '../../../core/http/if-match.js';
import { EventsService } from '../../events/index.js';
import { CategoryNotFoundError } from '../domain/ticket-type-errors.js';
import { TicketCategoriesRepository } from '../infrastructure/ticket-categories.repository.js';

function requireUuid(id: string): void {
  if (!z.uuid().safeParse(id).success) {
    throw new CategoryNotFoundError();
  }
}

@Injectable()
export class TicketCategoriesService {
  constructor(
    private readonly categories: TicketCategoriesRepository,
    private readonly events: EventsService,
  ) {}

  async list(eventId: string): Promise<CategoryList> {
    await this.events.find(eventId);

    return { items: await this.categories.list(eventId) };
  }

  async create(eventId: string, input: CategoryInput): Promise<CategoryView> {
    await this.events.find(eventId);

    const [category] = await this.categories.createMany(eventId, [input]);

    if (!category) {
      throw new Error('Creating a category returned nothing');
    }

    return category;
  }

  async addStarter(eventId: string, starter: CategoryStarter): Promise<CategoryList> {
    await this.events.find(eventId);

    return {
      items: await this.categories.createMany(
        eventId,
        CATEGORY_STARTERS[starter].map((name) => ({ name, description: '' })),
      ),
    };
  }

  async update(
    eventId: string,
    categoryId: string,
    ifMatch: string | undefined,
    input: CategoryInput,
  ): Promise<CategoryView> {
    await this.events.find(eventId);

    requireUuid(categoryId);

    return this.categories.update(categoryId, eventId, parseVersion(ifMatch), input);
  }

  async remove(eventId: string, categoryId: string): Promise<void> {
    await this.events.find(eventId);

    requireUuid(categoryId);
    await this.categories.remove(categoryId, eventId);
  }

  async reorder(eventId: string, categoryIds: string[]): Promise<CategoryList> {
    await this.events.find(eventId);
    await this.categories.reorder(eventId, categoryIds);

    return { items: await this.categories.list(eventId) };
  }
}
