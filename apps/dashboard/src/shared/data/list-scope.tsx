'use client';

import { usePendingWork } from '@mela/ui';
import type { Route } from 'next';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { createContext, use, useEffect, useRef, useTransition, type ReactNode } from 'react';

type ListChange = Record<string, string | null>;

type ListScopeValue = {
  params: URLSearchParams;
  isPending: boolean;
  /** Null removes a setting. Anything but a page change goes back to the first page. */
  change: (changes: ListChange) => void;
  /** The same, without a history entry. For a field that settles over and over as it's typed in. */
  replace: (changes: ListChange) => void;
};

const ListContext = createContext<ListScopeValue | null>(null);

export type ListScopeProps = { children: ReactNode };

/**
 * A list's search, filters, sort and page live in its address, so a view can be shared and the back
 * button works. The server renders each change, and the old rows stay and dim until it arrives.
 */
export function ListScope({ children }: ListScopeProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();

  /*
   * The same `isPending` the rows dim on, told to the page rail as well. This is the case no
   * loading boundary covers: a filter, a sort or a page keeps the same route segment, so Next
   * re-renders in place and `loading.tsx` is never remounted. Dimmed rows answer the person
   * looking at the table; the rail answers the one who has already looked back up at the toolbar
   * they just used.
   */
  usePendingWork(isPending);
  /*
   * What the address is about to be, which is not always what it is. A change builds on this
   * rather than on the render it was called from, for two reasons: a debounced write fires long
   * after that render, and a change made while an earlier one is still rendering has to build on
   * it. Otherwise searching and then choosing a filter inside the 300ms window applies the filter
   * and then drops it, because the waiting timer rebuilds the query from the pre-filter address.
   */
  const latest = useRef(new URLSearchParams(params));

  useEffect(() => {
    latest.current = new URLSearchParams(params);
  }, [params]);

  function navigate(changes: ListChange, isReplacing: boolean) {
    const next = new URLSearchParams(latest.current);

    // Any change but a page change goes back to the first page, and a cursor belongs to one list
    // as it was filtered and sorted, so it never outlives the page it was made for (decision 569).
    if (!('page' in changes)) {
      next.delete('page');
    }

    if (!('after' in changes)) {
      next.delete('after');
    }

    for (const [key, value] of Object.entries(changes)) {
      if (value === null) {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }

    latest.current = next;

    const query = next.toString();
    const href = `${pathname}${query ? `?${query}` : ''}` as Route;

    startTransition(() => {
      /*
       * Doc 04: a filter, a sort and a page are each a view of their own, so the back button steps
       * through them. Typing is the exception and replaces: a word would otherwise leave one entry
       * per pause in it, and back would walk the letters instead of leaving the search.
       */
      if (isReplacing) {
        router.replace(href, { scroll: false });
      } else {
        router.push(href, { scroll: false });
      }
    });
  }

  return (
    <ListContext.Provider
      value={{
        params: new URLSearchParams(params),
        isPending,
        change: (changes) => {
          navigate(changes, false);
        },
        replace: (changes) => {
          navigate(changes, true);
        },
      }}
    >
      {children}
    </ListContext.Provider>
  );
}

export function useList(): ListScopeValue {
  const scope = use(ListContext);

  if (!scope) {
    throw new Error('Lists must sit inside a ListScope');
  }

  return scope;
}
