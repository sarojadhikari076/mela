'use client';

import { useTranslations } from 'next-intl';
import { useLayoutEffect, useRef } from 'react';

import { usePathname } from '../../../i18n/navigation';
import { STICKY_BAR_HEIGHT } from '../../../lib/sticky-bar';
import { AppLink } from '../../app-link';

import { currentPage, currentPhoneTab, ME_PAGES } from './me-pages';

/** `/me`'s pages down the side from `md`, the current one marked, sticky under the header. */
export function MeNav() {
  const t = useTranslations('me.nav');
  const current = currentPage(usePathname())?.href;

  return (
    <nav aria-label={t('label')} className="hidden md:block">
      <ul className="sticky top-20 flex flex-col gap-1">
        {ME_PAGES.map(({ href, key, icon: Icon }) => {
          const isCurrent = href === current;

          return (
            <li key={href}>
              <AppLink
                aria-current={isCurrent ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-focus ${
                  isCurrent
                    ? 'bg-surface-secondary font-semibold text-foreground'
                    : 'text-muted hover:bg-surface-secondary hover:text-foreground'
                }`}
                href={href}
              >
                <Icon aria-hidden className="size-4 shrink-0" />
                {t(key)}
              </AppLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * `/me`'s tabs on a phone, pinned to the bottom as the app's are. It measures itself into
 * `--sticky-bar-height`, as `StickyActionBar` does, so the site's footer leaves room under itself
 * and the end of every page can be scrolled clear of the bar.
 */
export function MePhoneBar() {
  const t = useTranslations('me.nav');
  const current = currentPhoneTab(usePathname());
  const bar = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const node = bar.current;

    if (!node) {
      return;
    }

    const { style } = document.documentElement;
    const observer = new ResizeObserver(() => {
      // Zero from `md`, where the bar is hidden and the nav is down the side.
      style.setProperty(STICKY_BAR_HEIGHT, `${String(node.offsetHeight)}px`);
    });

    observer.observe(node);

    return () => {
      observer.disconnect();
      style.removeProperty(STICKY_BAR_HEIGHT);
    };
  }, []);

  return (
    <nav
      ref={bar}
      aria-label={t('label')}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden print:hidden"
    >
      <ul className="grid grid-cols-5">
        {ME_PAGES.filter(({ onPhone }) => onPhone).map(({ href, key, icon: Icon }) => {
          const isCurrent = href === current;

          return (
            <li key={href} className="flex">
              <AppLink
                aria-current={isCurrent ? 'page' : undefined}
                className={`flex min-h-14 w-full flex-col items-center justify-center gap-1 text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus ${
                  isCurrent ? 'font-semibold text-foreground' : 'text-muted'
                }`}
                href={href}
              >
                <Icon aria-hidden className={`size-5 ${isCurrent ? 'text-accent' : ''}`} />
                {t(`short.${key}`)}
              </AppLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
