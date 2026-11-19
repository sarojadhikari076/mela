'use client';

import { Plus } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';

import type { EventChoice } from '../../lib/event-choice';
import {
  currentEventGroup,
  eventFromPath,
  eventHref,
  eventNavGroups,
  SIDEBAR_EVENT_COOKIE,
} from '../../lib/navigation';
import { shownSidebarEvent } from '../../lib/sidebar-event';
import { useFeatures } from '../plan/plan-provider';
import { useProgressRouter } from '../use-progress-router';

import { EventPicker } from './event-picker';
import { SidebarLink } from './sidebar-link';
import { useSidebar } from './sidebar-state';

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

type EventSectionsProps = { slug: string; eventName: string | undefined; canEdit: boolean };

/** The event's six sections, the current one marked only on that event's own pages. */
function EventSections({ slug, eventName, canEdit }: EventSectionsProps) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const { isCollapsed } = useSidebar();
  const groups = eventNavGroups({ slug, canEdit, features: useFeatures() });
  const current =
    eventFromPath(pathname)?.slug === slug ? currentEventGroup(groups, pathname) : undefined;

  return (
    <nav aria-label={t('eventPages')} className="mt-1 flex flex-col gap-0.5">
      {groups.map(({ href, label, icon }) => (
        <SidebarLink
          key={href}
          prefetchOnHover
          href={href}
          icon={icon}
          isCurrent={current?.href === href}
          label={
            isCollapsed && eventName
              ? t('eventPage', { event: eventName, page: t(label) })
              : t(label)
          }
        />
      ))}
    </nav>
  );
}

/**
 * The event the sidebar holds: the one in the address, else the one chosen here, else the
 * server's choice, remembered in a cookie so leaving for Orders keeps it.
 */
function useSidebarEvent(events: readonly EventChoice[], defaultEventId: string | null) {
  const pathname = usePathname();
  const inAddress = eventFromPath(pathname);
  const [remembered, setRemembered] = useState(defaultEventId);
  // The address names the event by its web address. The cookie remembers it by id, which never changes.
  const selected = shownSidebarEvent(events, {
    slug: inAddress?.slug,
    chosen: remembered,
    fallback: defaultEventId,
  });
  const eventId = selected?.id;

  useEffect(() => {
    if (eventId) {
      document.cookie = `${SIDEBAR_EVENT_COOKIE}=${eventId}; path=/; max-age=${String(COOKIE_MAX_AGE_SECONDS)}; samesite=lax`;
    }
  }, [eventId]);

  return { inAddress, selected, slug: inAddress?.slug ?? selected?.slug, setRemembered };
}

export type EventNavProps = {
  events: EventChoice[];
  /** The server's choice when the page is no event's, from `chooseSidebarEvent`. */
  defaultEventId: string | null;
  canEditEvents: boolean;
  /** The event's menu beside the select, which only an event's own pages fill. */
  actions?: ReactNode;
};

/**
 * One event's sections, under the event select (decision 890): the event in the address, or the
 * one you were last in, so leaving for Orders or Finance doesn't take them away. A section with
 * several pages shows them as tabs on its page, so the list stays six long.
 */
export function EventNav({ events, defaultEventId, canEditEvents, actions }: EventNavProps) {
  const t = useTranslations('nav');
  const router = useProgressRouter();
  const { isCollapsed, onNavigate } = useSidebar();
  const { inAddress, selected, slug, setRemembered } = useSidebarEvent(events, defaultEventId);
  // An archived event stays reachable by its address, without crowding the list.
  const choices = events.filter(({ id, status }) => status !== 'ARCHIVED' || id === selected?.id);

  function choose(id: string) {
    const event = events.find((candidate) => candidate.id === id);

    if (!event) {
      return;
    }

    setRemembered(id);
    onNavigate?.();
    // Comparing tickets across events means staying on Tickets, not going back to the overview.
    const page = inAddress?.rest.split('/').slice(0, 2).join('/') ?? '';

    router.push(eventHref(event, page));
  }

  if (events.length === 0 && !inAddress) {
    return canEditEvents ? (
      <SidebarLink href="/events/new" icon={Plus} isCurrent={false} label={t('firstEvent')} />
    ) : null;
  }

  return (
    <div className="flex flex-col gap-0.5">
      {!isCollapsed && (
        <Paragraph size="xs" className="px-2.5 pb-1 font-medium text-muted">
          {t('event')}
        </Paragraph>
      )}
      <div className={`flex gap-1 ${isCollapsed ? 'flex-col items-center' : 'items-center'}`}>
        <div className="w-full min-w-0 flex-1">
          <EventPicker
            events={choices}
            isCollapsed={isCollapsed}
            selected={selected}
            onChoose={choose}
            {...(canEditEvents && {
              onCreate: () => {
                onNavigate?.();
                router.push('/events/new');
              },
            })}
          />
        </div>
        {actions}
      </div>
      {slug && <EventSections canEdit={canEditEvents} eventName={selected?.name} slug={slug} />}
    </div>
  );
}
