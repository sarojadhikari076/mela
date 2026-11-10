'use client';

import { usePendingWork } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useMemo, useTransition } from 'react';

type Router = ReturnType<typeof useRouter>;

export type ProgressRouter = Pick<Router, 'push' | 'replace' | 'refresh' | 'back'>;

/**
 * `useRouter`, with every navigation inside a transition that tells the page rail about itself.
 *
 * A `<Link>` has `useLinkStatus` and `AppLink` uses it. Code that navigates by hand has nothing
 * equivalent, so it has to say so itself, and the transition is what gives it something true to
 * say: React keeps the old screen up and `isPending` is high for exactly as long as the next one
 * is being rendered. `ListScope` has done this since lists got their filters; this is the same
 * three lines, named, so a breadcrumb or a row click does not each reinvent them.
 *
 * It is a drop-in: swap `useRouter()` for `useProgressRouter()` and nothing else changes. What
 * the transition adds beyond the reporting is that the old page stays interactive while the next
 * one renders, instead of the tree being torn down the instant the click lands.
 *
 * **Not for a background refresh.** `LiveProvider` calls `router.refresh()` whenever the event
 * stream says something changed, and nobody asked for that — a rail appearing because another
 * member sold a ticket would be movement with no cause on screen. Those call sites keep the plain
 * router on purpose.
 */
export function useProgressRouter(): ProgressRouter {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  usePendingWork(isPending);

  return useMemo(
    () => ({
      push: (...args) => {
        startTransition(() => {
          router.push(...args);
        });
      },
      replace: (...args) => {
        startTransition(() => {
          router.replace(...args);
        });
      },
      refresh: () => {
        startTransition(() => {
          router.refresh();
        });
      },
      back: () => {
        startTransition(() => {
          router.back();
        });
      },
    }),
    [router, startTransition],
  );
}
