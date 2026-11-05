'use client';

import type { Route } from 'next';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { createContext, use, useTransition, type ReactNode } from 'react';

type ListScopeValue = {
  params: URLSearchParams;
  isPending: boolean;
  /** Null removes a setting. Anything but a page change goes back to the first page. */
  change: (changes: Record<string, string | null>) => void;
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

  function change(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params);

    if (!('page' in changes)) {
      next.delete('page');
    }

    for (const [key, value] of Object.entries(changes)) {
      if (value === null) {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }

    const query = next.toString();

    startTransition(() => {
      router.replace(`${pathname}${query ? `?${query}` : ''}` as Route, { scroll: false });
    });
  }

  return (
    <ListContext.Provider value={{ params: new URLSearchParams(params), isPending, change }}>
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
