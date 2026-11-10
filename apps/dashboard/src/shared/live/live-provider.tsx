'use client';

import { EVERY_LIVE_OPERATION, liveQueryIds, operationOf } from '@mela/api-client/query';
import { usePendingWorkStore } from '@mela/ui';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { connectLive, type LiveMessage, type LiveStatus } from '../../lib/browser/live-connection';
import { interestOf, matters } from '../../lib/live-routes';

/**
 * The server sends a second's signals at once. Reading a busy page again takes several API calls,
 * so a page reads again at most this often, whatever an on-sale does. Cached reads are dropped on
 * the same beat, so a drawer and the page behind it never ask twice for one change.
 */
const REFRESH_GAP_MS = 3_000;

const Context = createContext<LiveStatus>('offline');

export function useLiveStatus(): LiveStatus {
  return useContext(Context);
}

export type LiveProviderProps = {
  organizationId: string;
  /** The addresses in event URLs, against the ids that signals carry. The layout already has it. */
  events: readonly { id: string; slug: string }[];
  children: ReactNode;
};

/**
 * Keeps the open page current. Cached reads are dropped by name, and server components are read
 * again with `router.refresh()`, which keeps what's typed and what's open. A hidden tab waits
 * until it's shown.
 *
 * Until Phase 4 the parts of a page that load themselves subscribed to the signals through a
 * `useLiveSignal` hook and reloaded by hand. They are queries now, so the cache is the
 * subscription and this only has to say what went stale.
 */
export function LiveProvider({ organizationId, events, children }: LiveProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const pendingWork = usePendingWorkStore();
  const eventIds = useMemo(() => new Map(events.map(({ slug, id }) => [slug, id])), [events]);
  const [status, setStatus] = useState<LiveStatus>('connecting');
  const refresh = useRef({
    last: 0,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
  });
  const isStale = useRef(false);
  /** What the signals heard since the last beat ask for, gathered so one beat answers them all. */
  const pending = useRef({ operations: new Set<string>(), serverComponents: false });

  /**
   * Drops the cached reads the signals made stale, then reads the server components again. The
   * cache goes first, so a part of the page that renders from both sees one change, not two.
   */
  const flush = useEffectEvent(() => {
    isStale.current = false;

    const { operations, serverComponents } = pending.current;

    pending.current = { operations: new Set(), serverComponents: false };

    if (operations.size > 0) {
      void queryClient.invalidateQueries({
        predicate: ({ queryKey }) => {
          const operation = operationOf(queryKey);

          return operation !== null && operations.has(operation);
        },
      });
    }

    if (serverComponents) {
      router.refresh();
    }
  });

  const flushSoon = useEffectEvent(() => {
    if (document.visibilityState === 'hidden') {
      isStale.current = true;
      return;
    }

    if (refresh.current.timer) {
      return;
    }

    const wait = Math.max(0, refresh.current.last + REFRESH_GAP_MS - Date.now());

    refresh.current.timer = setTimeout(() => {
      refresh.current = { last: Date.now(), timer: undefined };

      /*
       * Nobody asked for this beat, so it gives way to the page the person did ask for.
       *
       * `router.refresh()` refetches from the root, which makes it a new transition, and Next
       * writes the new address only once React commits the navigation -- `useLinkStatus` reports
       * pending "before history updates" for exactly this reason. So a beat landing before that
       * commit supersedes the navigation.
       *
       * **One beat is not the bug.** Measured with this guard removed, a single signal cost the
       * navigation one round trip and it still landed. What breaks it is a stream of beats while
       * each refetch takes longer than `REFRESH_GAP_MS`: every beat supersedes the one before it
       * before React can commit, so there is never a moment with nothing in flight and the
       * address is never written at all. A refresh also clears the router cache, so each beat has
       * the whole tree to fetch again and keeps itself slow. On a slow connection -- the case the
       * page rail exists for -- a busy on-sale starves the navigation for as long as it keeps
       * selling, and the click looks ignored.
       *
       * The page rail's counter already knows when the person is waiting, because every
       * hand-rolled navigation in the dashboard reports to it through `useProgressRouter` or
       * `ListScope`, so the beat asks it rather than guessing.
       *
       * The whole beat waits, the cached reads included, so the two still land together rather
       * than showing one change and then another. Nothing is lost by waiting: a navigation is
       * itself a server render, so the page it lands on is current anyway.
       */
      if (pendingWork?.isBusy()) {
        // `flush` is an effect event, so this is the same function every time and the store's set
        // holds one of it however many beats pass while the person is still waiting.
        pendingWork.whenIdle(flush);

        return;
      }

      flush();
    }, wait);
  });

  const receive = useEffectEvent((message: LiveMessage) => {
    if (message.kind === 'status') {
      setStatus(message.status);
      return;
    }

    const signals = message.kind === 'signals' ? message.signals : null;
    const interest = interestOf(pathname, (slug) => eventIds.get(slug) ?? null);
    // Null means signals may have been missed, so everything a topic can change is suspect.
    const stale =
      signals === null ? EVERY_LIVE_OPERATION : liveQueryIds(signals.map((s) => s.topic));

    for (const operation of stale) {
      pending.current.operations.add(operation);
    }

    if (signals === null ? interest.topics.length > 0 : signals.some((s) => matters(interest, s))) {
      pending.current.serverComponents = true;
    }

    if (pending.current.operations.size > 0 || pending.current.serverComponents) {
      flushSoon();
    }
  });

  useEffect(() => {
    const url = `${process.env.NEXT_PUBLIC_API_URL ?? ''}/v1/organizations/${organizationId}/live`;

    return connectLive(url, organizationId, receive);
  }, [organizationId]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && isStale.current) {
        flushSoon();
      }
    };

    document.addEventListener('visibilitychange', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  /**
   * A change heard on another page doesn't carry over to this one, which loaded fresh. Cached
   * reads are not route-bound, so anything already pending for them still stands.
   */
  useEffect(() => {
    isStale.current = false;
  }, [pathname]);

  useEffect(
    () => () => {
      clearTimeout(refresh.current.timer);
    },
    [],
  );

  return <Context value={status}>{children}</Context>;
}
