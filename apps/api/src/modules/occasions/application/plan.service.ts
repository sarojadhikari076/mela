import {
  MAX_PLAN_TASKS,
  isUuid,
  occasionCan,
  type NewPlanTask,
  type OccasionPlan,
  type PlanTask,
  type PlanTaskChange,
  newPlanTaskSchema,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import { OccasionNotAllowedError } from '#core/occasion-scope/occasion-errors.js';
import { Clock } from '#core/time/clock.js';

import { OccasionNotPlanningError } from '../domain/occasion-errors.js';
import {
  AssigneeNotFoundError,
  PlanTaskLimitError,
  PlanTaskNotFoundError,
} from '../domain/plan-errors.js';
import { byWhatIsNext, dueOf, missingTemplateTasks } from '../domain/plan-order.js';
import { MembersRepository } from '../infrastructure/members.repository.js';
import { dayOf } from '../infrastructure/occasion-rows.js';
import { OccasionsRepository } from '../infrastructure/occasions.repository.js';
import { PlanRepository, type PlanTaskRow } from '../infrastructure/plan.repository.js';

function toTask(row: PlanTaskRow, day: string | null): PlanTask {
  const { assignee } = row;

  return {
    id: row.id,
    key: row.key,
    title: row.title,
    due: dueOf({ dueOn: dayOf(row.dueOn), daysBefore: row.daysBefore }, day),
    daysBefore: row.daysBefore,
    assignee:
      assignee && assignee.removedAt === null
        ? { id: assignee.id, name: assignee.name, role: assignee.role }
        : null,
    doneAt: row.doneAt?.toISOString() ?? null,
  };
}

/**
 * A function's plan (K1.5, doc 24): the kind's checklist, timed from the function's day, and the
 * family's own tasks, each for one member. Anyone with `PLAN` changes it; a member without it may
 * tick off a task given to them, which is what the assignment is for.
 */
@Injectable()
export class PlanService {
  constructor(
    private readonly plan: PlanRepository,
    private readonly occasions: OccasionsRepository,
    private readonly members: MembersRepository,
    private readonly context: OccasionContext,
    private readonly clock: Clock,
  ) {}

  async read(): Promise<OccasionPlan> {
    const [{ occasion }, rows, members] = await Promise.all([
      this.occasions.current(),
      this.plan.list(),
      this.members.list(),
    ]);
    const day = dayOf(occasion.date);

    return {
      tasks: rows.map((row) => toTask(row, day)).toSorted(byWhatIsNext),
      people: members.map(({ id, name, role }) => ({ id, name, role })),
    };
  }

  /** The kind's template tasks the plan doesn't have, added after the rest. */
  async suggest(): Promise<OccasionPlan> {
    const { occasion } = await this.planning();

    await this.plan.addTemplate(missingTemplateTasks(occasion.kind, await this.plan.keys()));

    return this.read();
  }

  async add(input: NewPlanTask): Promise<PlanTask> {
    const { occasion } = await this.planning();
    const values = newPlanTaskSchema.parse(input);

    if ((await this.plan.count()) >= MAX_PLAN_TASKS) {
      throw new PlanTaskLimitError();
    }

    await this.assertAssignee(values.assigneeId);

    return toTask(await this.plan.add(values), dayOf(occasion.date));
  }

  async change(taskId: string, change: PlanTaskChange): Promise<PlanTask> {
    const { occasion } = await this.planning();
    const task = await this.find(taskId);
    const { isDone, ...rest } = change;
    const isOwnTick = Object.keys(rest).length === 0 && task.assigneeId === this.context.member.id;

    if (!occasionCan(this.context.member, 'PLAN') && !isOwnTick) {
      throw new OccasionNotAllowedError();
    }

    if (rest.assigneeId !== undefined) {
      await this.assertAssignee(rest.assigneeId);
    }

    const doneAt = isDone === undefined ? {} : { doneAt: isDone ? this.clock.now() : null };

    return toTask(await this.plan.change(task.id, { ...rest, ...doneAt }), dayOf(occasion.date));
  }

  async remove(taskId: string): Promise<void> {
    await this.planning();
    await this.plan.remove((await this.find(taskId)).id);
  }

  private async planning() {
    const current = await this.occasions.current();

    if (current.occasion.status !== 'PLANNING') {
      throw new OccasionNotPlanningError();
    }

    return current;
  }

  private async find(taskId: string): Promise<PlanTaskRow> {
    const task = isUuid(taskId) ? await this.plan.find(taskId) : null;

    if (!task) {
      throw new PlanTaskNotFoundError();
    }

    return task;
  }

  private async assertAssignee(assigneeId: string | null): Promise<void> {
    if (assigneeId !== null && !(isUuid(assigneeId) && (await this.members.find(assigneeId)))) {
      throw new AssigneeNotFoundError();
    }
  }
}
