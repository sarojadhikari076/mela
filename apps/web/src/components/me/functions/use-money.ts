'use client';

import {
  attempt,
  occasionMoneyControllerAddVendor,
  occasionMoneyControllerAddVendorPayment,
  occasionMoneyControllerChangeVendor,
  occasionMoneyControllerListVendors,
  occasionMoneyControllerRemoveVendor,
  occasionMoneyControllerRemoveVendorPayment,
} from '@mela/api-client';
import {
  occasionVendorListSchema,
  type NewOccasionVendor,
  type NewVendorPayment,
  type OccasionVendorChange,
  type OccasionVendorList,
} from '@mela/contracts';

import { browserApi } from '../../../lib/browser-api';
import { useProblem } from '../use-problem';
import { useRead } from '../use-read';

const EMPTY: OccasionVendorList = { vendors: [], totals: null };

/**
 * A function's vendors and money (K1.6): the list, its sums for a member with `MONEY`, and adding,
 * changing and removing vendors and their payments, each saying what went wrong or null.
 */
export function useMoney(occasionId: string) {
  const problemText = useProblem();
  const path = { occasionId };
  const read = useRead(
    `money:${occasionId}`,
    () => occasionMoneyControllerListVendors({ client: browserApi, path: { occasionId } }),
    (data) => occasionVendorListSchema.parse(data),
  );

  const done = (result: Awaited<ReturnType<typeof attempt>>) => {
    if (!result.ok) {
      return problemText(result);
    }

    read.reload();

    return null;
  };

  const vendorPath = (vendorId: string) => ({ ...path, vendorId });

  return {
    list: read.data ?? EMPTY,
    isLoaded: read.data !== null,
    add: async (body: NewOccasionVendor) =>
      done(
        await attempt(() => occasionMoneyControllerAddVendor({ client: browserApi, path, body })),
      ),
    change: async (vendorId: string, body: OccasionVendorChange) =>
      done(
        await attempt(() =>
          occasionMoneyControllerChangeVendor({
            client: browserApi,
            path: vendorPath(vendorId),
            body,
          }),
        ),
      ),
    remove: async (vendorId: string) =>
      done(
        await attempt(() =>
          occasionMoneyControllerRemoveVendor({
            client: browserApi,
            path: vendorPath(vendorId),
          }),
        ),
      ),
    pay: async (vendorId: string, body: NewVendorPayment) =>
      done(
        await attempt(() =>
          occasionMoneyControllerAddVendorPayment({
            client: browserApi,
            path: vendorPath(vendorId),
            body,
          }),
        ),
      ),
    unpay: async (vendorId: string, paymentId: string) =>
      done(
        await attempt(() =>
          occasionMoneyControllerRemoveVendorPayment({
            client: browserApi,
            path: { ...vendorPath(vendorId), paymentId },
          }),
        ),
      ),
  };
}
