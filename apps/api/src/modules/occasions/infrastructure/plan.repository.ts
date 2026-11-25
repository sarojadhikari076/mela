import type { PlanTaskKey } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import { OccasionPrismaService } from '#core/occasion-scope/occasion-prisma.service.js';

import { dateOf } from './occasion-rows.js';

const WITH_ASSIGNEE = {
  include: { assignee: { select: { id: true, name: true, role: true, removedAt: true } } },
} as const;

export type PlanTaskRow = Prisma.PlanTaskGetPayload<typeof WITH_ASSIGNEE>;

export type PlanTaskWrite = {
  title?: string;
  dueOn?: string | null;
  assigneeId?: string | null;
  doneAt?: Date | null;
};

export type NewTaskWrite = { title: string; dueOn: string | null; assigneeId: string | null };

/** A function's plan (K1.5), through the occasion client. */
@Injectable()
export class PlanRepository {
  constructor(
    private readonly occasions: OccasionPrismaService,
    private readonly context: OccasionContext,
  ) {}

  list(): Promise<PlanTaskRow[]> {
    return this.occasions.client.planTask.findMany({
      ...WITH_ASSIGNEE,
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
  }

  find(id: string): Promise<PlanTaskRow | null> {
    return this.occasions.client.planTask.findFirst({ ...WITH_ASSIGNEE, where: { id } });
  }

  count(): Promise<number> {
    return this.occasions.client.planTask.count();
  }

  async keys(): Promise<Set<PlanTaskKey>> {
    const rows = await this.occasions.client.planTask.findMany({
      where: { key: { not: null } },
      select: { key: true },
    });

    return new Set(rows.flatMap(({ key }) => (key === null ? [] : [key])));
  }

  /** Template tasks, after whatever the plan has, skipping any key already there. */
  async addTemplate(tasks: readonly { key: PlanTaskKey; daysBefore: number }[]): Promise<void> {
    const start = await this.nextPosition();

    await this.occasions.client.planTask.createManyAndReturn({
      data: tasks.map(({ key, daysBefore }, index) => ({
        occasionId: this.context.occasionId,
        key,
        daysBefore,
        position: start + index,
      })),
      skipDuplicates: true,
    });
  }

  async add(task: NewTaskWrite) {
    return this.occasions.client.planTask.create({
      ...WITH_ASSIGNEE,
      data: {
        occasionId: this.context.occasionId,
        title: task.title,
        dueOn: dateOf(task.dueOn),
        assigneeId: task.assigneeId,
        position: await this.nextPosition(),
      },
    });
  }

  change(id: string, change: PlanTaskWrite): Promise<PlanTaskRow> {
    const { dueOn, ...rest } = change;

    return this.occasions.client.planTask.update({
      ...WITH_ASSIGNEE,
      where: { id },
      data: { ...rest, ...(dueOn === undefined ? {} : { dueOn: dateOf(dueOn) }) },
    });
  }

  async remove(id: string): Promise<void> {
    await this.occasions.client.planTask.deleteMany({ where: { id } });
  }

  /** A removed co-host's tasks go back to nobody, for someone else to take. */
  async unassign(memberId: string): Promise<void> {
    await this.occasions.client.planTask.updateMany({
      where: { assigneeId: memberId },
      data: { assigneeId: null },
    });
  }

  private async nextPosition(): Promise<number> {
    const last = await this.occasions.client.planTask.aggregate({ _max: { position: true } });

    return (last._max.position ?? -1) + 1;
  }
}
