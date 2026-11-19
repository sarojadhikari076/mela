'use client';

import { ScrollShadow } from '@heroui/react';
import type { Route } from 'next';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { currentHref, type NavIcon } from '../lib/navigation';

import { AppLink } from './app-link';

export type NavTab = {
  href: Route;
  label: string;
  icon?: NavIcon;
  isCurrent?: boolean;
  /** How many the view holds, beside its name, as a list's state tabs show it. */
  count?: number;
};

const VARIANTS = {
  /** An object's sections under its header, as HeroUI's secondary tabs draw them. */
  underline: {
    list: 'flex min-w-max gap-1 border-b border-separator',
    tab: 'relative flex h-10 items-center gap-1.5 px-3 text-sm whitespace-nowrap text-muted transition-colors hover:text-foreground',
    current:
      'font-medium text-foreground after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent',
  },
  /** The pages of one section, as HeroUI's default tabs draw a segmented track. */
  track: {
    list: 'inline-flex min-w-max gap-1 rounded-lg bg-default p-1',
    tab: 'flex h-8 items-center gap-1.5 rounded-md px-3 text-sm whitespace-nowrap text-muted transition-colors hover:text-foreground',
    current: 'bg-segment font-medium text-segment-foreground shadow-xs',
  },
};

export type NavTabsProps = {
  label: string;
  tabs: readonly NavTab[];
  variant?: keyof typeof VARIANTS;
  className?: string;
};

/**
 * Sections that are pages, as a row of links (decision 743). Links rather than HeroUI `Tabs`,
 * because each section has its own address and a tab role would promise panels that aren't there.
 * The current one is the longest address the page is under, scrolled into view on a phone.
 */
export function NavTabs({ label, tabs, variant = 'underline', className = '' }: NavTabsProps) {
  const pathname = usePathname();
  const isDecided = tabs.some(({ isCurrent }) => isCurrent !== undefined);
  const current = isDecided
    ? tabs.find(({ isCurrent }) => isCurrent)?.href
    : currentHref(
        tabs.map(({ href }) => href),
        pathname,
      );
  const strip = useRef<HTMLDivElement>(null);
  const styles = VARIANTS[variant];

  useEffect(() => {
    strip.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [current]);

  return (
    <nav aria-label={label} className={`min-w-0 ${className}`}>
      <ScrollShadow ref={strip} hideScrollBar orientation="horizontal">
        <ul className={styles.list}>
          {tabs.map(({ href, label: tabLabel, icon: Icon, count }) => {
            const isCurrent = href === current;

            return (
              <li key={href} className="flex">
                <AppLink
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`${styles.tab} rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus ${isCurrent ? styles.current : ''}`}
                  href={href}
                >
                  {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
                  {tabLabel}
                  {count !== undefined && (
                    <span className="text-xs font-normal text-muted tabular-nums">{count}</span>
                  )}
                </AppLink>
              </li>
            );
          })}
        </ul>
      </ScrollShadow>
    </nav>
  );
}
