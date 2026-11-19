'use client';

import { BreadcrumbsItem, BreadcrumbsRoot, RouterProvider } from '@heroui/react';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import { askToLeave } from '../forms/leave-guard';
import { useProgressRouter } from '../use-progress-router';

export type PageBreadcrumbsProps = { items: { label: string; href?: Route }[] };

/**
 * HeroUI makes every crumb `shrink-0`, so a long event name doesn't shorten in a narrow navbar:
 * it runs out of its own box and paints under the search field and the account menu beside it.
 * These crumbs truncate instead.
 *
 * Which one gives way is the whole point. The first is the section and the last is the page
 * you're on, and both are short and worth reading, so the loss goes to whatever sits between
 * them — in this app, the event's name. The weights say that: a middle crumb shrinks 9999 times
 * faster than the last, so the last only starts to go once the middle has nothing left. The
 * first never shrinks.
 */
const TRUNCATES = 'min-w-0 [&>[data-slot=link]]:truncate [&>svg]:shrink-0';

/** The page you're on reads as text: `text-link` is underlined in this theme, not just coloured. */
const CURRENT = '[&>[data-current=true]]:text-foreground [&>[data-current=true]]:no-underline';

function itemClassName(index: number, count: number) {
  if (index === 0) {
    return CURRENT;
  }

  return `${TRUNCATES} ${CURRENT} ${index === count - 1 ? 'shrink' : 'shrink-[9999]'}`;
}

/** The last item is the current page, so it has no link. */
export function PageBreadcrumbs({ items }: PageBreadcrumbsProps) {
  const t = useTranslations('nav');
  const router = useProgressRouter();

  return (
    <RouterProvider
      navigate={(href) => {
        // A form with changes asks first, as `AppLink` does (decision 840).
        if (!askToLeave(href)) {
          router.push(href as Route);
        }
      }}
    >
      <nav aria-label={t('breadcrumb')} className="min-w-0">
        <BreadcrumbsRoot className="min-w-0 flex-nowrap">
          {items.map(({ label, href }, index) => (
            <BreadcrumbsItem key={label} className={itemClassName(index, items.length)} href={href}>
              {label}
            </BreadcrumbsItem>
          ))}
        </BreadcrumbsRoot>
      </nav>
    </RouterProvider>
  );
}
