import {
  PLAN_TEMPLATES,
  type OccasionKind,
  type PlanTask,
  type PlanTaskKey,
} from '@mela/contracts';

import { shiftDate } from './ceremony-dates.js';

/** A task's two ways of being timed. */
export type TaskTimingArgs = { dueOn: string | null; daysBefore: number | null };

/** When a task is due: a date the family set, else the template's days before the day. */
export function dueOf(task: TaskTimingArgs, day: string | null): string | null {
  if (task.dueOn !== null) {
    return task.dueOn;
  }

  return task.daysBefore === null || day === null ? null : shiftDate(day, -task.daysBefore);
}

/** The kind's template tasks a plan doesn't have yet, in the template's order. */
export function missingTemplateTasks(
  kind: OccasionKind,
  present: ReadonlySet<PlanTaskKey>,
): { key: PlanTaskKey; daysBefore: number }[] {
  return PLAN_TEMPLATES[kind].filter(({ key }) => !present.has(key));
}

/** Undone first, the soonest due first and undated after; then done, the latest done first. */
export function byWhatIsNext(a: PlanTask, b: PlanTask): number {
  const rank = (task: PlanTask) => (task.doneAt !== null ? 2 : task.due === null ? 1 : 0);
  const [left, right] = [rank(a), rank(b)];

  if (left !== right) {
    return left - right;
  }

  if (left === 2) {
    return (b.doneAt ?? '').localeCompare(a.doneAt ?? '');
  }

  return (a.due ?? '').localeCompare(b.due ?? '');
}
