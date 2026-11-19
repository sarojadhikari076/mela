'use client';

import { Separator } from '@heroui/react';
import type { Route } from 'next';
import { usePathname } from 'next/navigation';

import { currentHref } from '../../lib/navigation';
import { AppLink } from '../app-link';
import { NavTabs } from '../nav-tabs';

export type SettingsNavItem = {
  href: Route;
  label: string;
  /** Set apart under a rule, as the last thing in the list. */
  isSeparated?: boolean;
};

export type SettingsNavProps = { label: string; items: readonly SettingsNavItem[] };

/**
 * A settings area's pages (decision 841): a list down the side once the layout is wide enough,
 * and the scrolling tabs every other section uses below that, with the current one centred.
 * Links rather than HeroUI `Tabs`, as `NavTabs` is, because each page has its own address.
 */
export function SettingsNav({ label, items }: SettingsNavProps) {
  const pathname = usePathname();
  const current = currentHref(
    items.map(({ href }) => href),
    pathname,
  );

  return (
    <>
      <NavTabs className="@min-[52.5rem]/settings:hidden" label={label} tabs={items} />
      <nav
        aria-label={label}
        className="sticky top-6 hidden w-50 shrink-0 self-start @min-[52.5rem]/settings:block"
      >
        <ul className="flex flex-col gap-0.5">
          {items.map(({ href, label: itemLabel, isSeparated }) => {
            const isCurrent = href === current;

            return (
              <li key={href} className="flex flex-col">
                {isSeparated && <Separator className="my-2" />}
                <AppLink
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`flex min-h-9 items-center rounded-lg px-3 text-sm no-underline outline-none transition-colors hover:bg-default hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus ${isCurrent ? 'bg-default font-medium text-foreground' : 'text-muted'}`}
                  href={href}
                >
                  {itemLabel}
                </AppLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
