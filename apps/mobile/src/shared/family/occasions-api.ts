import {
  attempt,
  occasionMoneyControllerListVendors,
  occasionPlanControllerChangeTask,
  occasionPlanControllerReadPlan,
  occasionsControllerList,
  occasionsControllerRead,
} from '@mela/api-client';
import {
  occasionListSchema,
  occasionPlanSchema,
  occasionSchema,
  occasionVendorListSchema,
} from '@mela/contracts';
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
