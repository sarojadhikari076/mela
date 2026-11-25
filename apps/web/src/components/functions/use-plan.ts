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
import { useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { familyHeaders } from '../family/family-session';

const EMPTY: OccasionPlan = { tasks: [], people: [] };

/**
 * A function's plan (K1.5): its tasks and who they can go to, and adding, changing, ticking,
 * removing and suggesting tasks, each saying what went wrong or null once done. Read again when
 * the function's day moves, which moves every task timed from it.
 */
export function usePlan(occasionId: string, token: string, day: string | null) {
  const problemText = useProblemText();
  const [plan, setPlan] = useState<OccasionPlan | null>(null);
  const [tries, setTries] = useState(0);
  const headers = familyHeaders(token);
  const path = { occasionId };

  useEffect(() => {
    let isCurrent = true;

    void attempt(() =>
      occasionPlanControllerReadPlan({
        client: browserApi,
        headers: familyHeaders(token),
        path: { occasionId },
      }),
    ).then((result) => {
      if (isCurrent && result.ok) {
        setPlan(occasionPlanSchema.parse(result.data));
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [occasionId, token, tries, day]);

  const done = (result: Awaited<ReturnType<typeof attempt>>) => {
    if (!result.ok) {
      return problemText(result);
    }

    setTries((count) => count + 1);

    return null;
  };

  return {
    plan: plan ?? EMPTY,
    isLoaded: plan !== null,
    add: async (body: NewPlanTask) =>
      done(
        await attempt(() =>
          occasionPlanControllerAddTask({ client: browserApi, headers, path, body }),
        ),
      ),
    change: async (taskId: string, body: PlanTaskChange) =>
      done(
        await attempt(() =>
          occasionPlanControllerChangeTask({
            client: browserApi,
            headers,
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
            headers,
            path: { ...path, taskId },
          }),
        ),
      ),
    suggest: async () =>
      done(
        await attempt(() =>
          occasionPlanControllerSuggestPlan({ client: browserApi, headers, path }),
        ),
      ),
  };
}
