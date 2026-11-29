'use client';

import { ScrollShadow, tabsVariants } from '@heroui/react';
import { useEffect, useRef } from 'react';

import { usePathname } from '../../../i18n/navigation';
import { AppLink } from '../../app-link';

/** HeroUI's secondary tabs, as the dashboard's page strips are (decision 900). */
const slots = tabsVariants({ variant: 'secondary', align: 'start' });

export type NavTab = {
  href: string;
  label: string;
  /** How many the view holds, beside its name. */
  count?: number;
  /** Decided by the caller where the address alone can't say, as a list's state tabs. */
  isCurrent?: boolean;
};

export type NavTabsProps = { label: string; tabs: readonly NavTab[] };

/** The longest of these addresses the page is under. */
function currentOf(tabs: readonly NavTab[], pathname: string): string | undefined {
  const decided = tabs.find(({ isCurrent }) => isCurrent);

  if (decided || tabs.some(({ isCurrent }) => isCurrent !== undefined)) {
    return decided?.href;
  }

  return tabs.reduce<string | undefined>((best, { href }) => {
    const matches = pathname === href || pathname.startsWith(`${href}/`);

    return matches && (!best || href.length > best.length) ? href : best;
  }, undefined);
}

/**
 * Pages of one thing as links drawn as tabs, a function's console or a list's states: links, not
 * HeroUI `Tabs`, since each has its own address. A tab is 40px tall with no side padding, so the
 * first one's words start on the column's edge, and a strip wider than a phone scrolls, keeping
 * the current one in view.
 */
export function NavTabs({ label, tabs }: NavTabsProps) {
  const pathname = usePathname();
  const current = currentOf(tabs, pathname);
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    strip.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [current]);

  return (
    <nav aria-label={label} className={`${slots.base()} min-w-0`} data-orientation="horizontal">
      <div className={slots.tabListContainer()}>
        <ScrollShadow ref={strip} hideScrollBar orientation="horizontal">
          <ul className={`${slots.tabList()} gap-6`} data-orientation="horizontal">
            {tabs.map(({ href, label: name, count }) => {
              const isCurrent = href === current;

              return (
                <li key={href} className="flex">
                  <AppLink
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`${slots.tab()} h-10 w-auto shrink-0 gap-1.5 px-0 whitespace-nowrap no-underline`}
                    data-selected={isCurrent || undefined}
                    href={href}
                  >
                    {name}
                    {count !== undefined && (
                      <span className="text-xs font-normal text-muted tabular-nums">{count}</span>
                    )}
                    {isCurrent && <span aria-hidden className={slots.tabIndicator()} />}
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
