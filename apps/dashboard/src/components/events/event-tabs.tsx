'use client';

import { RouterProvider, Tabs } from '@heroui/react';
import type { Route } from 'next';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { eventNavItems } from '../../lib/navigation';
import { useFeatures } from '../../shared/plan/plan-provider';
import { useProgressRouter } from '../../shared/use-progress-router';

export type EventTabsProps = {
  /**
   * The **slug**, not the id. Both resolve -- `/events/<uuid>/orders` answers 200 -- but the
   * address bar holds the slug, so a tab built from the id navigates correctly and is never marked
   * current. The selected tab then falls back to the first one, and Overview looks current on
   * every page of an event.
   */
  eventSlug: string;
  canEdit: boolean;
};

/**
 * The sidebar does this job on a wide screen. A phone would need to open the drawer first, so an
 * event's pages sit across the top instead.
 *
 * HeroUI's own `Tabs`, not a row of buttons, because it is the segmented control the design
 * system already uses -- a `bg-default` track, a `bg-segment` indicator that slides, and
 * **chevrons with a fading edge instead of a scrollbar** when twelve pages do not fit, which is
 * every phone. `my-data.tsx` in the storefront uses the same composition.
 *
 * They are links, not panels: each tab is a page of its own, so it carries an `href` and the
 * address is what says which is current. `RouterProvider` hands the navigation to Next, the way
 * `page-breadcrumbs.tsx` does, so a tab is a client-side move rather than a full page load.
 */
export function EventTabs({ eventSlug, canEdit }: EventTabsProps) {
  const pathname = usePathname();
  const router = useProgressRouter();
  const t = useTranslations('nav');
  const features = useFeatures();
  const tabs = eventNavItems(eventSlug, canEdit, features);
  // A page under a tab, such as one ticket, keeps that tab marked rather than falling back to the
  // overview; the longest matching address wins, since every other one starts with the overview's.
  const current = tabs.reduce<string | undefined>((best, { href }) => {
    const matches = pathname === href || pathname.startsWith(`${href}/`);

    return matches && (!best || href.length > best.length) ? href : best;
  }, undefined);

  /*
   * Twelve pages do not fit a phone, so landing on Orders would show a strip starting at Overview
   * with the page you are on somewhere off to the right. The current tab is brought into view
   * instead, centred where there is room. `block: 'nearest'` keeps it to the strip: without it
   * the browser is free to scroll the page vertically as well, which on a phone means arriving at
   * an event already scrolled past its own heading.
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
          <Tabs.List aria-label={t('event')}>
            {tabs.map(({ href, label, icon: Icon }) => (
              <Tabs.Tab key={href} className="gap-1.5 whitespace-nowrap" href={href} id={href}>
                <Icon aria-hidden />
                {t(label)}
                <Tabs.Indicator />
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
      </Tabs>
    </RouterProvider>
  );
}
