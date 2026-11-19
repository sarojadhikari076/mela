import type { UrlObject } from 'node:url';

import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * Whether a form on the page has changes nobody has saved, so a link can ask before it leaves
 * (decision 840). A module of its own rather than a context, so `AppLink` and the breadcrumbs ask
 * it with no provider above them, and any form that renders a `SaveBar` is guarded for free.
 *
 * Forms hold the page; a link asks; the newest holder answers with "Leave without saving?", and
 * either settles the question (and leaves) or stays.
 */
type Listener = () => void;

const holders: symbol[] = [];
const listeners = new Set<Listener>();
let pending: string | null = null;

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: Listener) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/** Lets the page go again once a held form is saved, discarded or gone. */
export function releaseLeave(id: symbol): void {
  const index = holders.indexOf(id);

  if (index !== -1) {
    holders.splice(index, 1);
  }

  if (holders.length === 0 && pending !== null) {
    pending = null;
    emit();
  }
}

/** Holds the page until `release`, while a form has changes. */
export function holdLeave(id: symbol = Symbol('unsaved form')): {
  id: symbol;
  release: () => void;
} {
  if (!holders.includes(id)) {
    holders.push(id);
  }

  return {
    id,
    release: () => {
      releaseLeave(id);
    },
  };
}

/** A link on its way to `href`: true when a form holds the page, which then asks instead. */
export function askToLeave(href: string): boolean {
  if (holders.length === 0) {
    return false;
  }

  pending = href;
  emit();

  return true;
}

/** Where the person was going, for the holder that answers; null when nobody asked. */
export function leaveRequestFor(id: symbol): string | null {
  return holders.at(-1) === id ? pending : null;
}

/** They chose to leave: the question is answered, and this is where they were going. */
export function settleLeave(): string | null {
  const href = pending;

  pending = null;
  emit();

  return href;
}

/** They chose to stay. */
export function stayHere(): void {
  if (pending !== null) {
    pending = null;
    emit();
  }
}

/** Holds the page while `isDirty`, and returns where a link was going when one asked. */
export function useLeaveGuard(isDirty: boolean): { leavingTo: string | null; release: () => void } {
  // One id for the life of the form, so holding again after a save is the same holder.
  const [id] = useState(() => Symbol('unsaved form'));

  useEffect(() => {
    if (!isDirty) {
      return undefined;
    }

    holdLeave(id);

    return () => {
      releaseLeave(id);
    };
  }, [id, isDirty]);

  const leavingTo = useSyncExternalStore(
    subscribe,
    () => leaveRequestFor(id),
    () => null,
  );

  return {
    leavingTo,
    release: () => {
      releaseLeave(id);
    },
  };
}

/** A link's address as text, for asking. Next's `href` can be an object of a path and a query. */
export function hrefText(href: string | UrlObject): string {
  if (typeof href === 'string') {
    return href;
  }

  const query =
    typeof href.query === 'string'
      ? href.query
      : new URLSearchParams(
          Object.entries(href.query ?? {}).flatMap(([key, value]) =>
            (Array.isArray(value) ? value : [value])
              .filter((item) => item !== null && item !== undefined)
              .map((item): [string, string] => [key, String(item)]),
          ),
        ).toString();

  return `${href.pathname ?? ''}${query ? `?${query}` : ''}${href.hash ?? ''}`;
}
