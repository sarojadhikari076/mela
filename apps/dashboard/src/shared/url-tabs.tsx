'use client';

import { Tabs } from '@heroui/react';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';

export type UrlTab = { id: string; label: string; icon: ReactNode };

/**
 * The open tab lives in the address, so a link can open one, and reloading stays on it. History
 * calls don't refetch the page, and Next keeps `useSearchParams` in step with them.
 */
export function useUrlTab(tabs: readonly UrlTab[], fallback: string) {
  const pathname = usePathname();
  const params = useSearchParams();
  const requested = params.get('tab') ?? fallback;
  const selected = tabs.some(({ id }) => id === requested) ? requested : (tabs[0]?.id ?? fallback);

  function select(id: string) {
    const next = new URLSearchParams(params);

    next.set('tab', id);
    window.history.replaceState(null, '', `${pathname}?${next.toString()}`);
  }

  return [selected, select] as const;
}

export type TabListProps = { label: string; tabs: readonly UrlTab[] };

/**
 * **Each icon sits in its own Suspense boundary, because a server page's icon can still be on its
 * way when its tab first renders it** (decision 675).
 *
 * React Aria builds tabs as a collection, so a tab renders its content only after the page has
 * committed, in an urgent update, and React waits for streamed content only in a transition. The
 * server renderer splits a large row, which sends a page's later tab icons as rows of their own
 * behind the content. An icon still in flight suspends that urgent update, and with no boundary
 * nearer than the route's `loading.tsx` the whole page would hide, and the collection registering
 * again as it came back would hide it again, until React stopped the loop with error #185. Here
 * only that icon waits, and it appears when its row lands.
 */
export function TabList({ label, tabs }: TabListProps) {
  return (
    <Tabs.ListContainer className="w-fit max-w-full">
      <Tabs.List aria-label={label}>
        {tabs.map(({ id, label: tabLabel, icon }) => (
          <Tabs.Tab key={id} className="gap-1.5 whitespace-nowrap" id={id}>
            <Suspense fallback={null}>{icon}</Suspense>
            {tabLabel}
            <Tabs.Indicator />
          </Tabs.Tab>
        ))}
      </Tabs.List>
    </Tabs.ListContainer>
  );
}

export type UrlTabsProps = {
  label: string;
  tabs: readonly (UrlTab & { content: ReactNode })[];
  fallback: string;
};

/** Separate concerns on one page, with only the open tab's content on screen. */
export function UrlTabs({ label, tabs, fallback }: UrlTabsProps) {
  const [selected, select] = useUrlTab(tabs, fallback);

  return (
    <Tabs
      className="w-full"
      selectedKey={selected}
      onSelectionChange={(key) => {
        select(String(key));
      }}
    >
      <TabList label={label} tabs={tabs} />
      {tabs.map(({ id, content }) => (
        <Tabs.Panel key={id} className="px-0 pt-4" id={id}>
          {content}
        </Tabs.Panel>
      ))}
    </Tabs>
  );
}
