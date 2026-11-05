'use client';

import type { LiveSignal } from '@ticketpulse/contracts';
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
 * so a page reads again at most this often, whatever an on-sale does.
 */
const REFRESH_GAP_MS = 3_000;

type Listener = (signals: readonly LiveSignal[] | null) => void;

type LiveContext = {
  status: LiveStatus;
  /** Null means signals may have been missed. Returns the way to stop. */
  listen: (listener: Listener) => () => void;
};

const Context = createContext<LiveContext>({
  status: 'offline',
  listen: () => () => undefined,
});

export function useLiveStatus(): LiveStatus {
  return useContext(Context).status;
}

/** For a part of the page that loads itself, such as the order drawer. */
export function useLiveSignal(matches: (signal: LiveSignal) => boolean, onChange: () => void) {
  const { listen } = useContext(Context);
  const handle = useEffectEvent((signals: readonly LiveSignal[] | null) => {
    if (signals === null || signals.some(matches)) {
      onChange();
    }
  });

  useEffect(() => listen(handle), [listen]);
}

export type LiveProviderProps = {
  organizationId: string;
  /** The addresses in event URLs, against the ids that signals carry. The layout already has it. */
  events: readonly { id: string; slug: string }[];
  children: ReactNode;
};

/**
 * Keeps the open page current. Server components are read again with `router.refresh()`, which
 * keeps what's typed and what's open. A hidden tab waits until it's shown.
 */
export function LiveProvider({ organizationId, events, children }: LiveProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const eventIds = useMemo(() => new Map(events.map(({ slug, id }) => [slug, id])), [events]);
  const [status, setStatus] = useState<LiveStatus>('connecting');
  const listeners = useRef(new Set<Listener>());
  const [context] = useState<Pick<LiveContext, 'listen'>>(() => ({
    listen: (listener) => {
      listeners.current.add(listener);

      return () => {
        listeners.current.delete(listener);
      };
    },
  }));
  const refresh = useRef({
    last: 0,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
  });
  const isStale = useRef(false);

  const refreshSoon = useEffectEvent(() => {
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
      isStale.current = false;
      router.refresh();
    }, wait);
  });

  const receive = useEffectEvent((message: LiveMessage) => {
    if (message.kind === 'status') {
      setStatus(message.status);
      return;
    }

    const signals = message.kind === 'signals' ? message.signals : null;
    const interest = interestOf(pathname, (slug) => eventIds.get(slug) ?? null);

    listeners.current.forEach((listener) => {
      listener(signals);
    });

    if (signals === null ? interest.topics.length > 0 : signals.some((s) => matters(interest, s))) {
      refreshSoon();
    }
  });

  useEffect(() => {
    const url = `${process.env.NEXT_PUBLIC_API_URL ?? ''}/v1/organizations/${organizationId}/live`;

    return connectLive(url, organizationId, receive);
  }, [organizationId]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && isStale.current) {
        refreshSoon();
      }
    };

    document.addEventListener('visibilitychange', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // A change heard on another page doesn't carry over to this one, which loaded fresh.
  useEffect(() => {
    isStale.current = false;
  }, [pathname]);

  useEffect(
    () => () => {
      clearTimeout(refresh.current.timer);
    },
    [],
  );

  return <Context value={{ status, listen: context.listen }}>{children}</Context>;
}
