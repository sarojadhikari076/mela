'use client';

import { RouterProvider, Tabs } from '@heroui/react';
import type { Route } from 'next';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { eventNavItems } from '../../lib/navigation';
import { useProgressRouter } from '../../shared/use-progress-router';

export type EventTabsProps = {
  /**
   * The **slug**, not the id. Both resolve -- `/events/<uuid>/orders` answers 200 -- so tabs built
   * from the id navigated correctly and were never marked current, because the address bar holds
   * the slug and nothing a tab pointed at could ever equal it. The selected tab then fell back to
   * the first one, so Overview looked current on every page of an event.
   */
  eventSlug: string;
  canEdit: boolean;
};

/**
 * The sidebar does this job on a wide screen. A phone would need to open the drawer first, so an
 * event's pages sit across the top instead.
 *
 * These were a row of ghost buttons in an `overflow-x-auto` nav, which is why they never looked
 * like the rest of the app: a plain scrollbar under them, no segmented fill, and the current page
 * marked only by a slightly different button. HeroUI's own `Tabs` is the segmented control the
 * design system already uses -- a `bg-default` track, a `bg-segment` indicator that slides, and
 * **chevrons with a fading edge instead of a scrollbar** when twelve pages do not fit, which is
 * every phone. `my-data.tsx` in the storefront had the composition right already.
 *
 * They are links, not panels: each tab is a page of its own, so it carries an `href` and the
 * address is what says which is current. `RouterProvider` hands the navigation to Next, the way
 * `page-breadcrumbs.tsx` does, so a tab is a client-side move rather than a full page load.
 */
export function EventTabs({ eventSlug, canEdit }: EventTabsProps) {
  const pathname = usePathname();
  const router = useProgressRouter();
  const tabs = eventNavItems(eventSlug, canEdit);
  // A page under a tab, such as one ticket, keeps that tab marked rather than falling back to the
  // overview; the longest matching address wins, since every other one starts with the overview's.
  const current = tabs.reduce<string | undefined>((best, { href }) => {
    const matches = pathname === href || pathname.startsWith(`${href}/`);

    return matches && (!best || href.length > best.length) ? href : best;
  }, undefined);

  /*
   * Twelve pages do not fit a phone, so landing on Orders showed a strip starting at Overview with
   * the page you are on somewhere off to the right. The current tab is brought into view instead,
   * centred where there is room. `block: 'nearest'` keeps it to the strip: without it the browser
   * is free to scroll the page vertically as well, which on a phone means arriving at an event
   * already scrolled past its own heading.
   */
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    strip.current
      ?.querySelector('[data-selected="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [current]);

  return (
    <RouterProvider
      navigate={(href) => {
        router.push(href as Route);
      }}
    >
      <Tabs ref={strip} className="w-full" selectedKey={current}>
        <Tabs.ListContainer className="max-w-full">
          <Tabs.List aria-label="Event">
            {tabs.map(({ href, label, icon: Icon }) => (
              <Tabs.Tab key={href} className="gap-1.5 whitespace-nowrap" href={href} id={href}>
                <Icon aria-hidden />
                {label}
                <Tabs.Indicator />
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
      </Tabs>
    </RouterProvider>
  );
}
