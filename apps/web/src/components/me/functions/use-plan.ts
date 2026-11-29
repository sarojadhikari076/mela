'use client';

import {
  attempt,
  occasionPlanControllerAddTask,
  occasionPlanControllerChangeTask,
  occasionPlanControllerReadPlan,
  occasionPlanControllerRemoveTask,
  occasionPlanControllerSuggestPlan,
} from '@mela/api-client';
import {
  occasionPlanSchema,
  type NewPlanTask,
  type OccasionPlan,
  type PlanTaskChange,
} from '@mela/contracts';

import { browserApi } from '../../../lib/browser-api';
import { useProblem } from '../use-problem';
import { useRead } from '../use-read';

const EMPTY: OccasionPlan = { tasks: [], people: [] };

/**
 * A function's plan (K1.5): its tasks and who they can go to, and adding, changing, ticking,
 * removing and suggesting tasks, each saying what went wrong or null once done. Read again when
 * the function's day moves, which moves every task timed from it.
 */
export function usePlan(occasionId: string, day: string | null) {
  const problemText = useProblem();
  const path = { occasionId };
  const read = useRead(
    // The day is in the key: moving it moves every task timed from it.
    `plan:${occasionId}:${day ?? ''}`,
    () => occasionPlanControllerReadPlan({ client: browserApi, path: { occasionId } }),
    (data) => occasionPlanSchema.parse(data),
  );

  const done = (result: Awaited<ReturnType<typeof attempt>>) => {
    if (!result.ok) {
      return problemText(result);
    }

    read.reload();

    return null;
  };

  return {
    plan: read.data ?? EMPTY,
    isLoaded: read.data !== null,
    add: async (body: NewPlanTask) =>
      done(await attempt(() => occasionPlanControllerAddTask({ client: browserApi, path, body }))),
    change: async (taskId: string, body: PlanTaskChange) =>
      done(
        await attempt(() =>
          occasionPlanControllerChangeTask({
            client: browserApi,
            path: { ...path, taskId },
            body,
          }),
        ),
      ),
    remove: async (taskId: string) =>
      done(
        await attempt(() =>
          occasionPlanControllerRemoveTask({
            client: browserApi,
            path: { ...path, taskId },
          }),
        ),
      ),
    suggest: async () =>
      done(await attempt(() => occasionPlanControllerSuggestPlan({ client: browserApi, path }))),
  };
}
