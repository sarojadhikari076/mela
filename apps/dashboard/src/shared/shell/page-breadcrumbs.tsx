'use client';

import { ChevronRight } from '@gravity-ui/icons';
import { BreadcrumbsItem, BreadcrumbsRoot, RouterProvider } from '@heroui/react';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import type { EventCard } from '../../lib/event-card';
import { askToLeave } from '../forms/leave-guard';
import { useProgressRouter } from '../use-progress-router';

import { EventCrumb } from './event-crumb';

export type PageBreadcrumbsProps = {
  /** `event` marks the event's crumb on its pages, which shows who it is (decision 892). */
  items: { label: string; href?: Route; event?: EventCard }[];
};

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

/**
 * A phone has room for one crumb, and every page has its own title, so the trail there is the
 * event alone, inside one; elsewhere the top bar shows the logo instead (decision 892).
 */
const PHONE_HIDDEN = 'max-md:hidden';

function itemClassName(index: number, count: number) {
  if (index === 0) {
    return `${CURRENT} ${PHONE_HIDDEN}`;
  }

  return `${TRUNCATES} ${CURRENT} ${index === count - 1 ? 'shrink' : 'shrink-[9999]'} ${PHONE_HIDDEN}`;
}

/** The last item is the current page, so it has no link. */
export function PageBreadcrumbs({ items }: PageBreadcrumbsProps) {
  const t = useTranslations('nav');
  const router = useProgressRouter();
  const hasEvent = items.some(({ event }) => event !== undefined);

  return (
    <RouterProvider
      navigate={(href) => {
        // A form with changes asks first, as `AppLink` does (decision 840).
        if (!askToLeave(href)) {
          router.push(href as Route);
        }
      }}
    >
      <nav
        aria-label={t('breadcrumb')}
        className={`min-w-0 ${hasEvent ? '' : PHONE_HIDDEN}`}
        data-event-crumb={hasEvent || undefined}
      >
        <BreadcrumbsRoot className="min-w-0 flex-nowrap">
          {items.map(({ label, href, event }, index) =>
            event ? (
              <BreadcrumbsItem key={label} className="min-w-0 shrink-[9999]">
                {() => (
                  <>
                    <EventCrumb card={event} />
                    <ChevronRight
                      aria-hidden
                      className={`breadcrumbs__separator shrink-0 ${PHONE_HIDDEN}`}
                      data-slot="breadcrumbs-separator"
                    />
                  </>
                )}
              </BreadcrumbsItem>
            ) : (
              <BreadcrumbsItem
                key={label}
                className={itemClassName(index, items.length)}
                href={href}
              >
                {label}
              </BreadcrumbsItem>
            ),
          )}
        </BreadcrumbsRoot>
      </nav>
    </RouterProvider>
  );
}
