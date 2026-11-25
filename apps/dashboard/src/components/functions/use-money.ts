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
import { useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

const EMPTY: OccasionVendorList = { vendors: [], totals: null };

/**
 * A function's vendors and money (K1.6): the list, its sums for a member with `MONEY`, and adding,
 * changing and removing vendors and their payments, each saying what went wrong or null.
 */
export function useMoney(occasionId: string) {
  const problemText = useProblem();
  const [list, setList] = useState<OccasionVendorList | null>(null);
  const [tries, setTries] = useState(0);
  const path = { occasionId };

  useEffect(() => {
    let isCurrent = true;

    void attempt(() =>
      occasionMoneyControllerListVendors({
        client: browserApi,
        path: { occasionId },
      }),
    ).then((result) => {
      if (isCurrent && result.ok) {
        setList(occasionVendorListSchema.parse(result.data));
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [occasionId, tries]);

  const done = (result: Awaited<ReturnType<typeof attempt>>) => {
    if (!result.ok) {
      return problemText(result);
    }

    setTries((count) => count + 1);

    return null;
  };

  const vendorPath = (vendorId: string) => ({ ...path, vendorId });

  return {
    list: list ?? EMPTY,
    isLoaded: list !== null,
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
