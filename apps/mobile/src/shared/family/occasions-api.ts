import {
  attempt,
  occasionMoneyControllerListVendors,
  occasionPlanControllerAddTask,
  occasionPlanControllerChangeTask,
  occasionPlanControllerReadPlan,
  occasionPlanControllerRemoveTask,
  occasionsControllerFindSaait,
  occasionsControllerList,
  occasionsControllerRead,
  occasionsControllerStart,
} from '@mela/api-client';
import {
  occasionListSchema,
  occasionPlanSchema,
  occasionSchema,
  occasionVendorListSchema,
  saaitFinderSchema,
  type CreateOccasion,
  type NewPlanTask,
  type Occasion,
  type OccasionKind,
  type PlanTaskChange,
} from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../session';

import { FamilyCallFailed, read, retryUnlessRefused } from './family-api';

/** A family's functions (ADR 0013), on the account's session beside its palace bookings. */
export const occasionKeys = {
  list: ['family', 'occasions'] as const,
  one: (id: string) => ['family', 'occasion', id] as const,
  plan: (id: string) => ['family', 'occasion', id, 'plan'] as const,
  vendors: (id: string) => ['family', 'occasion', id, 'vendors'] as const,
  guests: (id: string) => ['family', 'occasion', id, 'guests'] as const,
};

/** Every function the account's mobiles belong to, as host or co-host: what comes next first. */
export const occasionListQuery = queryOptions({
  queryKey: occasionKeys.list,
  queryFn: () =>
    read(() => attempt(() => occasionsControllerList({ client: api })), occasionListSchema).then(
      ({ occasions }) => occasions,
    ),
  retry: retryUnlessRefused,
});

export const occasionQuery = (occasionId: string) =>
  queryOptions({
    queryKey: occasionKeys.one(occasionId),
    queryFn: () =>
      read(
        () =>
          attempt(() =>
            occasionsControllerRead({
              client: api,
              path: { occasionId },
            }),
          ),
        occasionSchema,
      ),
    retry: retryUnlessRefused,
  });

export const occasionPlanQuery = (occasionId: string) =>
  queryOptions({
    queryKey: occasionKeys.plan(occasionId),
    queryFn: () =>
      read(
        () =>
          attempt(() =>
            occasionPlanControllerReadPlan({
              client: api,
              path: { occasionId },
            }),
          ),
        occasionPlanSchema,
      ),
    retry: retryUnlessRefused,
  });

/** The vendors, with their sums only for a member who may see the money. */
export const occasionVendorsQuery = (occasionId: string) =>
  queryOptions({
    queryKey: occasionKeys.vendors(occasionId),
    queryFn: () =>
      read(
        () =>
          attempt(() =>
            occasionMoneyControllerListVendors({
              client: api,
              path: { occasionId },
            }),
          ),
        occasionVendorListSchema,
      ),
    retry: retryUnlessRefused,
  });

/** Ticks a task off, or back on; thrown as what the screen should say if refused. */
export async function tickTask(occasionId: string, taskId: string, isDone: boolean): Promise<void> {
  const result = await attempt(() =>
    occasionPlanControllerChangeTask({
      client: api,
      path: { occasionId, taskId },
      body: { isDone },
    }),
  );

  if (!result.ok) {
    throw new FamilyCallFailed(result.status, result.code);
  }
}

/** How far ahead saait days are offered, as on the storefront: a family fixes its day months before. */
const SAAIT_AHEAD_DAYS = 240;
const DAY_MS = 86_400_000;
const MOST_SAAIT_SHOWN = 24;

/** The kind's saait days still to come (doc 24), the same for everyone, so kept a day. */
export const saaitQuery = (kind: OccasionKind) =>
  queryOptions({
    queryKey: ['saait', kind] as const,
    queryFn: () => {
      const now = Date.now();
      const query = {
        kind,
        from: dateInNepal(new Date(now)),
        to: dateInNepal(new Date(now + SAAIT_AHEAD_DAYS * DAY_MS)),
      };

      return read(
        () => attempt(() => occasionsControllerFindSaait({ client: api, query })),
        saaitFinderSchema,
      ).then(({ dates }) => dates.slice(0, MOST_SAAIT_SHOWN));
    },
    staleTime: DAY_MS,
  });

/** Starts a function with the account's mobile as its host; refused, what the API said. */
export async function startOccasion(body: CreateOccasion) {
  const result = await attempt(() => occasionsControllerStart({ client: api, body }));

  return result.ok
    ? ({ ok: true, occasion: occasionSchema.parse(result.data) } as const satisfies {
        ok: true;
        occasion: Occasion;
      })
    : result;
}

/** Adds a task to the plan (PLAN); the call's own result, for the form to say a refusal. */
export const addTask = (occasionId: string, body: NewPlanTask) =>
  attempt(() =>
    occasionPlanControllerAddTask({
      client: api,
      path: { occasionId },
      body,
    }),
  );

/** Changes a task: its words, its day, who has it (PLAN). */
export const changeTask = (occasionId: string, taskId: string, body: PlanTaskChange) =>
  attempt(() =>
    occasionPlanControllerChangeTask({
      client: api,
      path: { occasionId, taskId },
      body,
    }),
  );

/** Takes a task off the plan (PLAN). */
export const removeTask = (occasionId: string, taskId: string) =>
  attempt(() =>
    occasionPlanControllerRemoveTask({
      client: api,
      path: { occasionId, taskId },
    }),
  );
