'use client';

import { Tabs } from '@heroui/react';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, type ComponentProps, type ReactNode } from 'react';

import { TAB_PANEL, TAB_STRIP, TABS_ROOT } from './tab-look';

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
 *
 * It is the same strip as `NavTabs` (decision 900): the chosen tab is scrolled into view where the
 * strip is wider than the screen, and HeroUI's scroll arrows stay hidden, as `NavTabs` has none.
 */
export function TabList({ label, tabs }: TabListProps) {
  return (
    <Tabs.ListContainer className="[&>button]:hidden">
      <Tabs.List aria-label={label} className={TAB_STRIP.list}>
        {tabs.map(({ id, label: tabLabel, icon }) => (
          <Tabs.Tab key={id} className={TAB_STRIP.tab} id={id}>
            {({ isSelected }) => (
              <>
                <Suspense fallback={null}>{icon}</Suspense>
                {tabLabel}
                <Tabs.Indicator />
                <KeepInView isSelected={isSelected} />
              </>
            )}
          </Tabs.Tab>
        ))}
      </Tabs.List>
    </Tabs.ListContainer>
  );
}

/**
 * Scrolls its tab to the middle of the strip once it is chosen. Inside the tab rather than on the
 * list, because React Aria draws the tabs from the collection it built, so a ref handed to
 * `Tabs.Tab` reaches only the copy it collected from.
 */
type KeepInViewProps = { isSelected: boolean };

function KeepInView({ isSelected }: KeepInViewProps) {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (isSelected) {
      marker.current?.parentElement?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  }, [isSelected]);

  return <span ref={marker} aria-hidden className="hidden" />;
}

export type PageTabsProps = Omit<ComponentProps<typeof Tabs>, 'variant' | 'align'>;

/**
 * HeroUI's `Tabs` in the dashboard's one look (decision 900): its secondary variant, with what they
 * switch 24px under the hairline. Every set of panels starts here, so none can be drawn as a pill.
 */
export function PageTabs({ className = '', ...props }: PageTabsProps) {
  return (
    <Tabs align="start" className={`${TABS_ROOT} ${className}`} variant="secondary" {...props} />
  );
}

export type PageTabPanelProps = ComponentProps<typeof Tabs.Panel>;

/** One tab's content, with nothing between it and the gap `PageTabs` sets. */
export function PageTabPanel({ className = '', ...props }: PageTabPanelProps) {
  return <Tabs.Panel className={`${TAB_PANEL} ${className}`} {...props} />;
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
    <PageTabs
      selectedKey={selected}
      onSelectionChange={(key) => {
        select(String(key));
      }}
    >
      <TabList label={label} tabs={tabs} />
      {tabs.map(({ id, content }) => (
        <PageTabPanel key={id} id={id}>
          {content}
        </PageTabPanel>
      ))}
    </PageTabs>
  );
}
