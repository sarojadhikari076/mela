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

import { familyHeaders, FamilyCallFailed, read, retryUnlessRefused } from './family-api';
import type { FamilyProof } from './kept-proofs';

/**
 * A family's functions (ADR 0013), kept under the number that opened them beside its palace
 * bookings, so forgetting a number forgets both (`familyKeys.ofPhone`).
 */
export const occasionKeys = {
  list: (phone: string) => ['family', phone, 'occasions'] as const,
  one: (phone: string, id: string) => ['family', phone, 'occasion', id] as const,
  plan: (phone: string, id: string) => ['family', phone, 'occasion', id, 'plan'] as const,
  vendors: (phone: string, id: string) => ['family', phone, 'occasion', id, 'vendors'] as const,
  guests: (phone: string, id: string) => ['family', phone, 'occasion', id, 'guests'] as const,
};

/** Every function a number belongs to, as host or co-host: what comes next first. */
export const occasionListQuery = ({ phone, token }: FamilyProof) =>
  queryOptions({
    queryKey: occasionKeys.list(phone),
    queryFn: () =>
      read(
        () =>
          attempt(() => occasionsControllerList({ client: api, headers: familyHeaders(token) })),
        occasionListSchema,
      ).then(({ occasions }) => occasions),
    retry: retryUnlessRefused,
  });

export const occasionQuery = ({ phone, token }: FamilyProof, occasionId: string) =>
  queryOptions({
    queryKey: occasionKeys.one(phone, occasionId),
    queryFn: () =>
      read(
        () =>
          attempt(() =>
            occasionsControllerRead({
              client: api,
              path: { occasionId },
              headers: familyHeaders(token),
            }),
          ),
        occasionSchema,
      ),
    retry: retryUnlessRefused,
  });

export const occasionPlanQuery = ({ phone, token }: FamilyProof, occasionId: string) =>
  queryOptions({
    queryKey: occasionKeys.plan(phone, occasionId),
    queryFn: () =>
      read(
        () =>
          attempt(() =>
            occasionPlanControllerReadPlan({
              client: api,
              path: { occasionId },
              headers: familyHeaders(token),
            }),
          ),
        occasionPlanSchema,
      ),
    retry: retryUnlessRefused,
  });

/** The vendors, with their sums only for a member who may see the money. */
export const occasionVendorsQuery = ({ phone, token }: FamilyProof, occasionId: string) =>
  queryOptions({
    queryKey: occasionKeys.vendors(phone, occasionId),
    queryFn: () =>
      read(
        () =>
          attempt(() =>
            occasionMoneyControllerListVendors({
              client: api,
              path: { occasionId },
              headers: familyHeaders(token),
            }),
          ),
        occasionVendorListSchema,
      ),
    retry: retryUnlessRefused,
  });

/** Ticks a task off, or back on; thrown as what the screen should say if refused. */
export async function tickTask(
  { token }: FamilyProof,
  occasionId: string,
  taskId: string,
  isDone: boolean,
): Promise<void> {
  const result = await attempt(() =>
    occasionPlanControllerChangeTask({
      client: api,
      path: { occasionId, taskId },
      headers: familyHeaders(token),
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

/** Starts a function with the number as its host; refused, what the API said. */
export async function startOccasion({ token }: FamilyProof, body: CreateOccasion) {
  const result = await attempt(() =>
    occasionsControllerStart({ client: api, headers: familyHeaders(token), body }),
  );

  return result.ok
    ? ({ ok: true, occasion: occasionSchema.parse(result.data) } as const satisfies {
        ok: true;
        occasion: Occasion;
      })
    : result;
}

/** Adds a task to the plan (PLAN); the call's own result, for the form to say a refusal. */
export const addTask = ({ token }: FamilyProof, occasionId: string, body: NewPlanTask) =>
  attempt(() =>
    occasionPlanControllerAddTask({
      client: api,
      path: { occasionId },
      headers: familyHeaders(token),
      body,
    }),
  );

/** Changes a task: its words, its day, who has it (PLAN). */
export const changeTask = (
  { token }: FamilyProof,
  occasionId: string,
  taskId: string,
  body: PlanTaskChange,
) =>
  attempt(() =>
    occasionPlanControllerChangeTask({
      client: api,
      path: { occasionId, taskId },
      headers: familyHeaders(token),
      body,
    }),
  );

/** Takes a task off the plan (PLAN). */
export const removeTask = ({ token }: FamilyProof, occasionId: string, taskId: string) =>
  attempt(() =>
    occasionPlanControllerRemoveTask({
      client: api,
      path: { occasionId, taskId },
      headers: familyHeaders(token),
    }),
  );
