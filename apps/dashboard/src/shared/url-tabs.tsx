'use client';

import { Tabs } from '@heroui/react';
import { usePathname, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';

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

export function TabList({ label, tabs }: TabListProps) {
  return (
    <Tabs.ListContainer className="w-fit max-w-full">
      <Tabs.List aria-label={label}>
        {tabs.map(({ id, label: tabLabel, icon }) => (
          <Tabs.Tab key={id} className="gap-1.5 whitespace-nowrap" id={id}>
            {icon}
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
