'use client';

import { boxOfficeControllerListEvents, organizationsControllerList } from '@mela/api-client';
import {
  boxOfficeEventListSchema,
  membershipListSchema,
  roleCan,
  type BoxOfficeEvent,
} from '@mela/contracts';
import { useCallback, useEffect, useState } from 'react';

import { browserApi } from './browser-api';

/** An event this person can sell at, with the organisation every call needs. */
export type SellableEvent = BoxOfficeEvent & { organizationId: string; organizationName: string };

/**
 * What this person can sell, across every organisation where their role allows it (decision 457):
 * a Seller only where something was set aside for them. Never kept on the phone, because a sale
 * needs a connection anyway: capacity is decided on the server.
 */
async function loadSellable(): Promise<SellableEvent[]> {
  const { data } = await organizationsControllerList({ client: browserApi, throwOnError: true });
  const memberships = membershipListSchema
    .parse(data)
    // Only where Mela has the box office on, which the API would refuse otherwise (decision 498).
    .items.filter(
      ({ role, features }) => roleCan(role, 'write', 'BoxOffice') && features.boxOffice,
    );
  const lists = await Promise.all(
    memberships.map(async ({ id, name }) => {
      const reply = await boxOfficeControllerListEvents({
        client: browserApi,
        path: { orgId: id },
        throwOnError: true,
      });

      return boxOfficeEventListSchema
        .parse(reply.data)
        .items.map((event) => ({ ...event, organizationId: id, organizationName: name }));
    }),
  );

  return lists.flat();
}

export type BoxOfficeState = {
  /** Null while loading. */
  events: SellableEvent[] | null;
  problem: 'noSignal' | null;
  /** Reads them again, such as after a sale, so what is left is current. */
  reload: () => void;
};

export function useBoxOffice(isSignedIn: boolean): BoxOfficeState {
  const [events, setEvents] = useState<SellableEvent[] | null>(null);
  const [problem, setProblem] = useState<'noSignal' | null>(null);
  const [asked, setAsked] = useState(0);

  useEffect(() => {
    if (!isSignedIn) {
      return;
    }

    let isCurrent = true;

    loadSellable().then(
      (loaded) => {
        if (isCurrent) {
          setEvents(loaded);
          setProblem(null);
        }
      },
      () => {
        if (isCurrent) {
          setEvents((current) => current ?? []);
          setProblem('noSignal');
        }
      },
    );

    return () => {
      isCurrent = false;
    };
  }, [isSignedIn, asked]);

  const reload = useCallback(() => {
    setAsked((count) => count + 1);
  }, []);

  return { events, problem, reload };
}
