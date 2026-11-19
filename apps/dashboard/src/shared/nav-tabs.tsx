'use client';

import { ScrollShadow } from '@heroui/react';
import type { Route } from 'next';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { currentHref, type NavIcon } from '../lib/navigation';

import { AppLink } from './app-link';
import { TAB_SLOTS, TAB_STRIP } from './tab-look';

export type NavTab = {
  href: Route;
  label: string;
  icon?: NavIcon;
  isCurrent?: boolean;
  /** How many the view holds, beside its name, as a list's state tabs show it. */
  count?: number;
};

export type NavTabsProps = {
  label: string;
  tabs: readonly NavTab[];
  /**
   * Ignored: every strip of pages has one look (decision 900), so `track` draws the same tabs,
   * until the event header stops passing it. A choice over one list, such as a range, is
   * `LinkSegmented`.
   */
  variant?: 'underline' | 'track';
  className?: string;
};

/**
 * Sections that are pages, as links (decision 743) drawn as HeroUI's secondary tabs, stacked over
 * the page at every width (decision 900). Links rather than HeroUI `Tabs`, because each section
 * has its own address and a tab role would promise panels that aren't there. The current one is
 * the longest address the page is under, scrolled into view where the strip is wider than the
 * screen.
 */
export function NavTabs({ label, tabs, className = '' }: NavTabsProps) {
  const pathname = usePathname();
  const isDecided = tabs.some(({ isCurrent }) => isCurrent !== undefined);
  const current = isDecided
    ? tabs.find(({ isCurrent }) => isCurrent)?.href
    : currentHref(
        tabs.map(({ href }) => href),
        pathname,
      );
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    strip.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [current]);

  return (
    <nav
      aria-label={label}
      className={`${TAB_SLOTS.root} min-w-0 ${className}`}
      data-orientation="horizontal"
    >
      {/* The hairline is on the container, as HeroUI draws it, so it holds still as the row scrolls. */}
      <div className={TAB_SLOTS.container}>
        <ScrollShadow ref={strip} hideScrollBar orientation="horizontal">
          <ul className={`${TAB_SLOTS.list} ${TAB_STRIP.list}`} data-orientation="horizontal">
            {tabs.map(({ href, label: tabLabel, icon: Icon, count }) => {
              const isCurrent = href === current;

              return (
                <li key={href} className="flex">
                  <AppLink
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`${TAB_SLOTS.tab} ${TAB_STRIP.tab} no-underline`}
                    data-selected={isCurrent || undefined}
                    href={href}
                  >
                    {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
                    {tabLabel}
                    {count !== undefined && (
                      <span className="text-xs font-normal text-muted tabular-nums">{count}</span>
                    )}
                    {isCurrent && <span aria-hidden className={TAB_SLOTS.indicator} />}
                  </AppLink>
                </li>
              );
            })}
          </ul>
        </ScrollShadow>
      </div>
    </nav>
  );
}
